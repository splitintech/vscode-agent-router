const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vscode = require("vscode");

exports.run = async () => {
  const ext = vscode.extensions.getExtension("splitin.agent-router");
  assert.ok(ext, "Install the candidate VSIX first");
  await ext.activate();
  const workspace = vscode.workspace.workspaceFolders[0].uri.fsPath;
  const catalog = path.join(workspace, "peers.json");
  fs.writeFileSync(catalog, JSON.stringify({version: 1, peers: [{
    id: "fixture-git", title: "Fixture Git", kind: "platform", runtimes: ["local"],
    capabilities: ["launch"], transports: {cli: {bin: "git", allow: ["version"]}},
  }]}));
  const sdk = id => require(require.resolve("@modelcontextprotocol/sdk/client/" + id + ".js", {
    paths: [process.env.AGENT_ROUTER_SMOKE_SOURCE],
  }));
  const { Client } = sdk("index");
  const { StdioClientTransport } = sdk("stdio");
  async function connect() {
    const client = new Client({name: "editor-acceptance", version:"1.0.0"});
    await client.connect(new StdioClientTransport({
      command: process.execPath, args: [path.join(ext.extensionPath, "dist", "mcp.js")], cwd: workspace,
      env: { PATH: process.env.PATH, ELECTRON_RUN_AS_NODE: "1", AGENT_ROUTER_CATALOG: catalog,
        AGENT_ROUTER_CWD: workspace, AGENT_ROUTER_STATE_DIR: process.env.AGENT_ROUTER_STATE_DIR },
    }));
    return client;
  }
  let launch;
  const first = await connect();
  try {
    const tools = await first.listTools();
    assert.ok(tools.tools.some(t => t.name === "route"));
    const response = await first.callTool({name: "route", arguments: {
      peer: "fixture-git", action: "launch", transport: "cli", params: {argv: ["version"]},
    }});
    launch = JSON.parse(response.content[0].text);
    assert.equal(launch.ok, true);
  } finally { await first.close(); }
  const second = await connect();
  try {
    const lookup = await second.callTool({name: "job_status", arguments:{jobId: launch.jobId}});
    const job = JSON.parse(lookup.content[0].text);
    assert.match(job.stdout, /^git version /);
    assert.equal(job.status, "succeeded");
    const editorJobs = await vscode.commands.executeCommand("agentRouter.listJobs");
    const same = editorJobs.find(entry => entry.id === job.id);
    assert.equal(same.stdout, job.stdout);
    await vscode.commands.executeCommand("agentRouter.openJob", same);
  } finally { await second.close(); }
  fs.writeFileSync(process.env.AGENT_ROUTER_EDITOR_RECEIPT, JSON.stringify({
    editor: vscode.env.appName, version: vscode.version, extension: ext.packageJSON.version,
    result: "installed, activated, routed Git, reopened stdio, opened matching workspace result",
  }));
};
