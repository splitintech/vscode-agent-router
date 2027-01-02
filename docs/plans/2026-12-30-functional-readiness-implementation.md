# vscode-agent-router implementation and acceptance plan

30 December 2026 · Proposed work · [Functional readiness audit](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/docs/audits/2026-12-30-functional-readiness.md) · [Planning baseline](https://github.com/splitintech/vscode-agent-router/commit/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc).

**Starting point.** The extension builds and its routing tests pass. End-to-end acceptance depends on the configured editor and peer.

**Accountable roles.** Extension and MCP maintainers own routing and job display. Each editor/peer integration owner confirms its real client behavior.

**Prepare before starting.** Prepare clean supported VS Code and Cursor profiles, a disposable workspace, one known task and test accounts only for the transports selected for qualification.

## Remaining audit items

| Audited workflow | Open work recorded in the audit | Steps |
| --- | --- | --- |
| Connect an agent | Install the extension in a supported editor and connect a real agent to the documented stdio command. | 1, 2, 4 |
| Dispatch and observe a job | Validate one real round-trip per advertised integration and show the remote result in the originating job view. | 2, 3, 4 |

## Implementation sequence

### 1. Qualify a fresh extension and MCP install

Build/package the extension and install it in each supported editor profile. Launch the built stdio server using the documented MCP configuration. Inspect the peer list, available tools and missing-credential status.

**Acceptance.** The editor loads the actual candidate extension and an external MCP client can list the expected tools. A configured peer becomes discoverable without relying on a development checkout.

### 2. Exercise each peer and transport explicitly

Build a matrix from the current peer catalog. For each advertised MCP, CLI, HTTP/API, Slack, cloud job or IDE handoff, record prerequisites, supported action and expected observable endpoint. For an IDE launch require acknowledgement from the receiving extension or declare the result launch-only.

**Acceptance.** Every advertised route has a completed test or a recorded external dependency. The operator can distinguish opening an editor, job acceptance and a finished external task.

### 3. Return the result to the originating job

Run a harmless bounded task through the editor and inspect the provider ID, progress polling, terminal result and display in the Jobs view. Include cancellation or unsupported cancellation, expired session and a temporarily missing peer.

**Acceptance.** The final artifact/result matches the remote job and appears in the correct workspace. Reconnect and a timeout produce a stable recoverable state.

### 4. Fix transport-specific failures and package

Create a regression fixture for each mismatch between declared capabilities and observed behavior. Build a versioned VSIX and inspect its dependency and prompt contents. Publish to each marketplace only if it is an intended channel and read back that version from a fresh client.

**Acceptance.** The installed candidate passes the verified peer matrix and names any qualified version/host restrictions in the release notes.

## Implementation and acceptance, 1 January 2027

1. An external MCP SDK client launched the packaged 0.1.1 server, listed 12 peers and nine tools, and read this repository through both the GitHub CLI and HTTP API. Set `AGENT_ROUTER_CWD` to the folder open in the editor. Current editor hosts register the packaged MCP definition. Earlier hosts print its installed script path for manual setup.
2. An installed program, present credential or configured MCP entry marks a detected transport. The matrix also records the evidence required to qualify a provider operation.
3. MCP and the Jobs view share private per-workspace records across processes. An IDE handoff records `handed_off`. Synchronous CLI jobs store stdout and stderr separately, including output written to stderr with a zero exit status. Cursor Cloud saves the agent and run IDs, polls the originating run and supports cancellation. Tests exercise failed polls, expired credentials, cancellation, recovery of older Cursor jobs with a single provider run, and a late poll after terminal output. A restarted MCP process returned the original successful GitHub job. The extension can import an individually selected older job.
4. The adapter suite passed 34 tests. TypeScript, prompt checks, the 58-file migration inventory, the packaged MCP handshake and bundled prompt selection passed. Cursor's extension host (editor API 1.151.1) installed and activated 0.1.1 in a disposable profile, discovered the registered native MCP server, called Git through the packaged stdio runtime, reconnected and opened the matching Jobs result. Linux VS Code runs the fresh-profile installation and job smoke as a CI job. On 1 January 2027, the Visual Studio Marketplace listed 0.1.0 and Open VSX returned 404 for 0.1.1.

| Peer | Operation and acceptance |
| --- | --- |
| Cursor | The installed editor discovered the router's native MCP registration. Composer is a launch-only handoff. HTTP fixtures cover the cloud launch, interrupted poll, result and cancellation. A live cloud run needs a designated account and repository. |
| Claude | The packaged prefilled Claude Code URI and prompt selection passed. Its recipient must submit the prompt. |
| Codex | Handoff and file commands target the OpenAI editor extension. Qualification of an actual reply needs its signed-in account. |
| ChatGPT | Editor handoff uses the advertised OpenAI extension. An actual reply needs its account. |
| Slack | CLI and Web API adapters passed fixtures. Message delivery requires a designated workspace and channel. |
| GitHub | Both CLI and HTTP read this repository through the installed package. The CLI result survived a stdio restart. |
| Railway | CLI and upstream MCP configuration discovered. CLI/API status or deployment requires a designated project and applicable account credentials. |
| Vercel | `vercel inspect` succeeded through the packaged MCP router against an authenticated disposable preview. The CLI wrote its result to stderr. The workspace regression verifies that a restarted MCP client can retrieve stderr for both successful and failed CLI jobs. A repeat of the live inspection qualifies the corrected result display. Earlier records retain their saved fields, and an earlier inspection needs a fresh run to capture discarded stderr. API and upstream MCP operations require an authorized account and designated project. |
| Supabase | CLI and upstream MCP configuration discovered. CLI/API project reads require an authorized account. Database mutations require a test instance. |
| Stripe | CLI discovered. A live CLI/API operation needs a test-mode account and fixture. |
| Linear | API and upstream MCP require a configured workspace for a live issue operation. |
| Ideation HQ | Job-hook fixtures passed. A live project and authenticated hook are required for a delivery receipt. |

The client calls configured upstream MCP tools directly. The router provides CLI and HTTP dispatch. Marketplace publication and operations involving a live provider account have separate acceptance steps in the matrix.

## Verification

- Run adapter and job fixtures. `npm test`.
- Compile the extension and MCP runtime. `npm run build`.
- Verify the extension package contents. `npm run check:package`.
- Install and exercise the candidate in a disposable editor profile. `bash scripts/check-editor.sh <editor-cli> <vsix> [editor-executable]`.

## Recovery and handoff

Disable the failing peer capability and retain its external job ID for reconciliation. Restore the last working extension package and verify the Jobs view can still display previously recorded jobs.

## Source and test references

- [MCP example configuration](../../mcp.example.json)
- [MCP tools](../../src/mcp/createServer.ts)
- [Editor MCP registration](../../src/ext/mcpHost.ts)
- [Workspace job storage](../../src/core/fileJobs.ts)
- [Editor Jobs commands](../../src/extension.ts)
- [Editor smoke test](../../scripts/editor-smoke.cjs)
- [Repository release](../repository-release.md)
