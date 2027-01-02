import { spawn } from "node:child_process";

export function shouldOpenExternalUri(): boolean {
  return process.env.AGENT_ROUTER_DRY_RUN !== "1" && process.env.VITEST !== "true";
}

/** Open a vscode:// / cursor:// URI from the MCP child (no executeCommand there). */
export async function openExternalUri(uri: string): Promise<void> {
  if (!shouldOpenExternalUri()) return;
  const platform = process.platform;
  if (platform === "darwin") {
    await openUri("open", [uri]);
    return;
  }
  if (platform === "win32") {
    await openUri("rundll32.exe", ["url.dll,FileProtocolHandler", uri]);
    return;
  }
  await openUri("xdg-open", [uri]);
}

function openUri(cmd: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { stdio: "ignore" });
    child.on("error", reject);
    child.once("close", code => code === 0 ? resolve() : reject(new Error(`Editor opener exited ${code}`)));
  });
}
