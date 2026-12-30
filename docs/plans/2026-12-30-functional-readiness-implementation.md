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

## Verification

- Run adapter and job fixtures. `npm test`.
- Compile the extension and MCP runtime. `npm run build`.
- Verify the extension package contents. `npm run check:package`.

## Recovery and handoff

Disable the failing peer capability and retain its external job ID for reconciliation. Restore the last working extension package and verify the Jobs view can still display previously recorded jobs.

## Source and test references

- [mcp.example.json](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/mcp.example.json)
- [src/mcp/createServer.ts](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/src/mcp/createServer.ts)
- [src/ext/mcpHost.ts](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/src/ext/mcpHost.ts)
- [src/core/jobs.ts](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/src/core/jobs.ts)
- [src/extension.ts](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/src/extension.ts)
- [docs/repository-release.md](https://github.com/splitintech/vscode-agent-router/blob/eeb47d9f544f36d904209dcad1b34d0c8e5c73cc/docs/repository-release.md)
