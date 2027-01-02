# Changelog

## 0.1.1

- Share workspace job records across the editor and packaged MCP clients.
- Show launch-only handoffs, synchronous command output, and Cursor Cloud run status separately in Jobs.
- Keep CLI stdout and stderr in saved jobs, including successful Vercel inspection output written to stderr.
- Register the packaged MCP server with compatible Cursor and VS Code hosts.

Download `agent-router-vsix` from **Artifacts** on the candidate’s **Standalone extension checks** run. Extract the archive and install `agent-router-0.1.1.vsix` through the editor’s **Install from VSIX** command. [GitHub Actions workflow runs](https://github.com/splitintech/vscode-agent-router/actions/workflows/ci.yml)

## 0.1.0

- First Marketplace / Open VSX listing for SplitIn Agent Router (`splitin.agent-router`).
- Route Claude, Codex, and ChatGPT through official IDE extensions; platform tools stay on CLI/API.
- MCP tools, Peers + Jobs sidebar, and `vscode://splitin.agent-router/launch`.
