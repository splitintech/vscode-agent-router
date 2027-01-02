import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { JobStore } from "../src/core/jobs";
import { workspaceJobFiles } from "../src/core/fileJobs";
import { AgentRouter, createContext } from "../src/core/router";
import { PeerRegistry } from "../src/core/registry";
import { cancelJob, pollJob } from "../src/core/poll";
import { createMcpServer } from "../src/mcp/createServer";

afterEach(() => vi.unstubAllGlobals());

it("retrieves both CLI output channels from MCP after reopening the workspace", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-router-"));
  const registry = new PeerRegistry({
    version: 1,
    transportPreference: ["cli"],
    peers: [{
      id: "fixture-cli",
      title: "Fixture CLI",
      kind: "platform",
      runtimes: ["local"],
      capabilities: ["launch"],
      transports: { cli: { bin: process.execPath, allow: ["-e"] } },
    }],
  });
  const ctx = createContext({ cwd: dir, env: {} });
  async function connect() {
    const store = new JobStore(workspaceJobFiles(dir, dir));
    const server = createMcpServer(new AgentRouter(registry, ctx, store));
    const client = new Client({ name: "workspace-test", version: "1.0.0" });
    const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
    await server.connect(serverTransport);
    await client.connect(clientTransport);
    return {
      async call(name: string, args: Record<string, unknown> = {}) {
        const result = await client.callTool({ name, arguments: args });
        const [content] = result.content as { type: string; text: string }[];
        expect(content.type).toBe("text");
        return JSON.parse(content.text);
      },
      async close() { await client.close(); await server.close(); },
    };
  }

  try {
    const legacy = new JobStore(workspaceJobFiles(dir, dir)).recordLaunch({
      peer: "fixture-cli", runtime: "local", ok: true, status: "succeeded", stdout: "previous result",
    });
    const first = await connect();
    const expected = [
      { status: "succeeded", stdout: "", stderr: "preview is ready" },
      { status: "failed", stdout: "partial result", stderr: "inspection failed", error: "inspection failed" },
    ];
    const ids: string[] = [];
    try {
      for (const output of expected) {
        const script = `process.stdout.write(${JSON.stringify(output.stdout)}); `
          + `process.stderr.write(${JSON.stringify(output.stderr)}); process.exitCode = ${output.error ? 1 : 0};`;
        const launch = await first.call("route", {
          peer: "fixture-cli", action: "launch", transport: "cli", params: { argv: ["-e", script] },
        });
        expect(launch).toMatchObject({ ok: !output.error, stdout: output.stdout, stderr: output.stderr });
        ids.push(launch.jobId);
      }
    } finally { await first.close(); }

    const second = await connect();
    try {
      const jobs = await second.call("list_jobs");
      const previous = jobs.find((job: { id: string }) => job.id === legacy.id);
      expect(previous).toMatchObject({ stdout: "previous result", status: "succeeded" });
      expect(previous).not.toHaveProperty("stderr");
      for (const [index, id] of ids.entries()) {
        const record = { id, ...expected[index] };
        expect(jobs).toContainEqual(expect.objectContaining(record));
        expect(await second.call("job_status", { jobId: id, refresh: true })).toMatchObject(record);
      }
    } finally { await second.close(); }
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

it("reconciles a specific cloud run across clients and preserves its terminal result", async () => {
  const dir = mkdtempSync(join(tmpdir(), "agent-router-"));
  try {
    const store = () => new JobStore(workspaceJobFiles(dir, dir));
    const ctx = createContext({ cwd: dir, env: { CURSOR_API_KEY: "fixture" } });
    const request = vi.fn().mockResolvedValueOnce(Response.json({ agent: { id: "agent-1" }, run: { id: "run-2" } }))
      .mockResolvedValueOnce(new Response("session expired", {status:401}))
      .mockRejectedValueOnce(new Error("temporary outage"))
      .mockResolvedValueOnce(Response.json({status:"FINISHED", result:"fixture artifact"}));
    vi.stubGlobal("fetch", request);
    const router = new AgentRouter(new PeerRegistry(), ctx, store());
    const launch = await router.route({peer:"cursor",action:"launch",runtime:"cloud",prompt:"read the fixture"});
    expect(launch.jobId).toBe("run-2");
    const second = store();
    const job = second.get("run-2")!;
    expect(job.remoteId).toBe("agent-1");
    for (const error of ["session expired","temporary outage"]) {
      const observation = await pollJob(job, ctx);
      expect(observation.status).toBe("running");
      expect(observation.error).toBe(error);
      second.upsert(observation);
    }
    second.upsert(await pollJob(job, ctx));
    expect(String(request.mock.calls[3][0])).toMatch(/agents\/agent-1\/runs\/run-2$/);
    expect(router.jobs.upsert(job)).toMatchObject({status:"succeeded",stdout:"fixture artifact"});
    expect(store().get("run-2")).toMatchObject({status:"succeeded",stdout:"fixture artifact"});
    expect(new JobStore(workspaceJobFiles(join(dir,"elsewhere"),dir)).list()).toEqual([]);
    expect((await cancelJob(store().get("run-2")!,ctx)).ok).toBe(false);
  } finally { rmSync(dir,{recursive:true,force:true}); }
});

it("reports the provider cancellation result only after the identified run answers", async () => {
  const job = new JobStore().recordLaunch({peer:"cursor",runtime:"cloud",remoteId:"a",runId:"r",ok:true});
  const request = vi.fn().mockResolvedValueOnce(Response.json({id:"r"}))
    .mockResolvedValueOnce(Response.json({status:"CANCELLED"}));
  vi.stubGlobal("fetch", request);
  const response = await cancelJob(job,createContext({env:{CURSOR_API_KEY:"fixture"}}));
  expect(response.job?.status).toBe("cancelled");
  expect(String(request.mock.calls[0][0])).toMatch(/agents\/a\/runs\/r\/cancel$/);
});

it("recovers a legacy Cursor agent only when its original run can be identified", async () => {
  const job = new JobStore().recordLaunch({ peer: "cursor", runtime: "cloud", remoteId: "agent-1", ok: true });
  const ctx = createContext({ env: { CURSOR_API_KEY: "fixture" } });
  const request = vi.fn()
    .mockResolvedValueOnce(Response.json({ items: [{ id: "newer" }, { id: "older" }] }))
    .mockResolvedValueOnce(Response.json({ items: [{ id: "original" }], nextCursor: null }))
    .mockResolvedValueOnce(Response.json({ status: "FINISHED", result: "original result" }));
  vi.stubGlobal("fetch", request);

  expect(await pollJob(job, ctx)).toMatchObject({ status: "running", error: expect.stringContaining("could not be identified") });
  expect(await pollJob(job, ctx)).toMatchObject({ runId: "original", status: "succeeded", stdout: "original result" });
  expect(String(request.mock.calls[2][0])).toMatch(/agents\/agent-1\/runs\/original$/);
});
