import { join } from "node:path";
import * as vscode from "vscode";
import { mcpEnv } from "./routerFactory";

interface CursorMcp {
  registerServer?(config: {
    name: string;
    server: { command: string; args: string[]; env?: Record<string, string> };
  }): void;
  unregisterServer?(name: string): void;
}

function cursorMcp(): CursorMcp | undefined {
  const cursor = (vscode as unknown as { cursor?: { mcp?: CursorMcp } }).cursor;
  return cursor?.mcp;
}

export function startMcpHost(
  context: vscode.ExtensionContext,
  output: vscode.OutputChannel,
): vscode.Disposable {
  const mcpJs = join(context.extensionPath, "dist", "mcp.js");
  const env = Object.fromEntries(
    Object.entries({ ...mcpEnv(context), ELECTRON_RUN_AS_NODE: "1" }).filter((entry): entry is [string, string] => typeof entry[1] === "string"),
  );
  const api = cursorMcp();

  if (typeof api?.registerServer === "function") {
    try {
      api.registerServer({
        name: "agent-router",
        server: { command: process.execPath, args: [mcpJs], env },
      });
      output.appendLine("Registered agent-router MCP via vscode.cursor.mcp.registerServer");
      return new vscode.Disposable(() => api.unregisterServer?.("agent-router"));
    } catch (err) {
      output.appendLine(`Cursor MCP registration failed: ${(err as Error).message}`);
    }
  }

  if (vscode.lm?.registerMcpServerDefinitionProvider && vscode.McpStdioServerDefinition) {
    const definition = new vscode.McpStdioServerDefinition("Agent Router", process.execPath, [mcpJs], env);
    definition.cwd = vscode.workspace.workspaceFolders?.[0]?.uri;
    return vscode.lm.registerMcpServerDefinitionProvider("agent-router.server", {
      provideMcpServerDefinitions: () => [definition],
    });
  }

  output.appendLine(`Configure your MCP client with command "node" and the absolute argument ${JSON.stringify(mcpJs)}.`);
  return new vscode.Disposable(() => {});
}
