# vscode-agent-router functional readiness audit

30 December 2026 · Reviewed `main` at [78b3d8c5ff](https://github.com/splitintech/vscode-agent-router/commit/78b3d8c5ff337f50d17a68c82e5452b64400e95e).

**The extension builds and its routing tests pass. End-to-end acceptance depends on the configured editor and peer.**

A VS Code/Cursor extension and stdio MCP entry point dispatch work through configured MCP, CLI, API and IDE handoffs. Cloud jobs and Slack depend on credentials and externally operated endpoints.

## User workflows and backend coverage

| Workflow | Evidence at this revision | Remaining boundary |
| --- | --- | --- |
| Connect an agent | A source build produces the stdio MCP entry point. The example agent config launches the built server. Thirty-one local tests passed. | Install the extension in a supported editor and connect a real agent to the documented stdio command. |
| Dispatch and observe a job | The implementation distinguishes job submission, polling, editor launch and adapters for specific peers. Opening an editor is one stage in a handoff. | Validate one real round-trip per advertised integration and show the remote result in the originating job view. |

## Verification record

| Check | Entry point | Observed result |
| --- | --- | --- |
| build | `npm run build` | Passed |
| tests | `npm test` | Passed · 31 passed (31) |

GitHub reported **success** on the reviewed commit.

- [check (22)](https://github.com/splitintech/vscode-agent-router/actions/runs/51585790901/job/159438725328) — success.
- [check (24)](https://github.com/splitintech/vscode-agent-router/actions/runs/51585790901/job/159438724830) — success.

## Distribution and hosted evidence

GitHub listed no published release for this repository at the time of review. The source revision is identified above.

The [public engineering page](https://www.splitin.net/engineering/open-internal-tools/vscode-agent-router) returned HTTP 200 with Vercel’s `react-request-ssr` response header and a heading in the original HTML. This checks the product page. The workflow results above describe the executable itself.

## Acceptance still open

Capture one completed agent task through the editor, then qualify additional configured peers individually, including failed dispatch and polling recovery.

## Reviewed source

- [mcp.example.json](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/mcp.example.json)
- [src/mcp/createServer.ts](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/src/mcp/createServer.ts)
- [src/ext/mcpHost.ts](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/src/ext/mcpHost.ts)
- [src/core/jobs.ts](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/src/core/jobs.ts)
- [src/extension.ts](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/src/extension.ts)
- [docs/repository-release.md](https://github.com/splitintech/vscode-agent-router/blob/78b3d8c5ff337f50d17a68c82e5452b64400e95e/docs/repository-release.md)
