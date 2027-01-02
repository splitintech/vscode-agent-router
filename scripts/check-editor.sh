#!/usr/bin/env bash
set -euo pipefail
editor=${1:?Supply an editor CLI path}
vsix=${2:?Supply the candidate VSIX path}
app=${3:-$(dirname "$(dirname "$editor")")/code}
export AGENT_ROUTER_SMOKE_SOURCE
AGENT_ROUTER_SMOKE_SOURCE=$(cd "$(dirname "$0")/.." && pwd)
root=$(mktemp -d "${TMPDIR:-/tmp}/agent-router-editor.XXXXXX")
trap 'rm -rf "$root"' EXIT
mkdir -p "$root/driver" "$root/workspace" "$root/home"
echo '{"name":"router-smoke-driver","publisher":"splitin-test","version":"0.0.1","engines":{"vscode":"^1.93.0"},"main":"./index.cjs"}' > "$root/driver/package.json"
echo 'exports.activate = () => {};' > "$root/driver/index.cjs"
cp "$(dirname "$0")/editor-smoke.cjs" "$root/driver/test.cjs"
args=(--user-data-dir "$root/profile" --extensions-dir "$root/extensions" --disable-telemetry --disable-updates)
isolated_env=(env -u ELECTRON_RUN_AS_NODE "HOME=$root/home" "XDG_CONFIG_HOME=$root/home/.config" "XDG_DATA_HOME=$root/home/.local/share")
"${isolated_env[@]}" "$editor" "${args[@]}" --install-extension "$vsix" --force
"${isolated_env[@]}" AGENT_ROUTER_STATE_DIR="$root/state" AGENT_ROUTER_EDITOR_RECEIPT="$root/receipt.json" "$app" "${args[@]}" --disable-gpu --disable-workspace-trust --skip-welcome --extensionDevelopmentPath="$root/driver" --extensionTestsPath="$root/driver/test.cjs" "$root/workspace"
test -s "$root/receipt.json"
if grep -q '"editor":"Cursor"' "$root/receipt.json"; then
  native_log=$(find "$root/profile/logs" -name 'MCP user-splitin.agent-router-extension-agent-router.log' -print -quit)
  test -n "$native_log"
  printf 'Cursor discovered the registered Agent Router MCP server.\n'
fi
cat "$root/receipt.json"
printf '\n'
