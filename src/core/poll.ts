import type { AdapterContext } from "./types";
import { isTerminalStatus, type Job, type JobStatus } from "./jobs";
import { callHttpApi } from "../transports/http";
import { runCli, which } from "../transports/cli";

function now(): string {
  return new Date().toISOString();
}

function mapCursorStatus(raw: unknown): JobStatus {
  const value = String(raw ?? "").toLowerCase();
  if (["finished", "completed", "complete", "succeeded", "success"].includes(value)) {
    return "succeeded";
  }
  if (["cancelled", "canceled"].includes(value)) return "cancelled";
  if (["error", "failed", "expired"].includes(value)) {
    return "failed";
  }
  if (["queued", "pending", "creating"].includes(value)) return "queued";
  if (["running", "in_progress", "waiting_for_background_work"].includes(value)) return "running";
  return "unknown";
}

export async function pollJob(job: Job, ctx: AdapterContext): Promise<Job> {
  if (isTerminalStatus(job.status)) return job;
  const updatedAt = now();
  if (job.runtime === "ide") return { ...job, status: "handed_off", updatedAt };
  if (job.runtime !== "cloud" || !job.remoteId) return job;
  if (job.peer === "cursor") {
    const apiKey = ctx.settings.cursorApiKey || ctx.env.CURSOR_API_KEY;
    if (!apiKey) {
      return { ...job, updatedAt, error: "CURSOR_API_KEY missing for poll" };
    }
    const runsPath = `/v1/agents/${encodeURIComponent(job.remoteId)}/runs`;
    const getCursor = (path: string) => callHttpApi(
      { baseUrl: "https://api.cursor.com", authEnv: "CURSOR_API_KEY" },
      { method: "GET", path, timeoutMs: ctx.settings.timeoutMs },
      { ...ctx.env, CURSOR_API_KEY: apiKey },
    );
    let runId = job.runId;
    if (!runId) {
      const runs = await getCursor(`${runsPath}?limit=2`);
      if (!runs.ok) return { ...job, updatedAt, error: runs.text };
      const { items, nextCursor } = (runs.data ?? {}) as { items?: { id: string }[]; nextCursor?: string };
      // An earlier job stored only its agent ID. Only a single run can be identified safely.
      if (items?.length === 1 && !nextCursor) runId = items[0].id;
      if (!runId) return { ...job, updatedAt, error: "The original Cursor run could not be identified from this agent ID." };
    }
    const res = await getCursor(`${runsPath}/${encodeURIComponent(runId)}`);
    const data = res.data as {
      status?: string;
      result?: string;
      target?: { url?: string };
    };
    const status = mapCursorStatus(data?.status);
    const url =
      (typeof data?.target?.url === "string" && data.target.url) || job.url;
    return {
      ...job,
      runId,
      status: res.ok ? status : job.status,
      updatedAt,
      url,
      stdout: res.ok ? (data?.result ?? (typeof res.data === "string" ? res.data : JSON.stringify(res.data))) : job.stdout,
      error: res.ok ? undefined : res.text,
    };
  }

  if (job.peer === "codex") {
    const bin = (await which("codex")) ?? "codex";
    const remoteId = job.remoteId || job.id;
    const ran = await runCli(bin, ["cloud", "status", remoteId], {
      cwd: ctx.cwd,
      env: ctx.env,
      timeoutMs: Math.min(ctx.settings.timeoutMs, 30_000),
    });
    const blob = `${ran.stdout}\n${ran.stderr}`.toLowerCase();
    let status: JobStatus = "running";
    if (blob.includes("fail") || blob.includes("error")) status = "failed";
    else if (blob.includes("complete") || blob.includes("success") || blob.includes("finished")) {
      status = "succeeded";
    }
    return {
      ...job,
      status: ran.code === 0 ? status : job.status,
      updatedAt,
      stdout: ran.stdout,
      error: ran.code === 0 ? undefined : ran.stderr,
    };
  }

  if (job.peer === "claude") {
    return {
      ...job,
      status: job.url ? "running" : job.status,
      updatedAt,
      url: job.url || "https://claude.ai/code",
    };
  }

  return { ...job, updatedAt };
}

export async function cancelJob(job: Job, ctx: AdapterContext) {
  if (job.peer !== "cursor" || !job.remoteId || !job.runId || isTerminalStatus(job.status)) {
    return { ok: false, error: "Cancellation requires an active Cursor cloud run with its provider run ID." };
  }
  const token = ctx.settings.cursorApiKey || ctx.env.CURSOR_API_KEY;
  if (!token) return { ok: false, error: "CURSOR_API_KEY missing for cancellation" };
  const response = await callHttpApi({ baseUrl: "https://api.cursor.com", authEnv: "CURSOR_API_KEY" }, {
    method: "POST", timeoutMs: ctx.settings.timeoutMs,
    path: `/v1/agents/${encodeURIComponent(job.remoteId)}/runs/${encodeURIComponent(job.runId)}/cancel`,
  }, { ...ctx.env, CURSOR_API_KEY: token });
  return response.ok ? { ok: true, job: await pollJob(job, ctx) } : { ok: false, error: response.text };
}
