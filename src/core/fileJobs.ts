import { createHash, randomUUID } from "node:crypto";
import { existsSync, linkSync, mkdirSync, readFileSync, readdirSync, realpathSync, renameSync, unlinkSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { isTerminalStatus, type Job, type JobPersist } from "./jobs";

function key(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** Both the editor and its stdio clients open the same private workspace store. */
export function workspaceJobFiles(cwd: string, root = join(homedir(), ".agent-router", "jobs")): JobPersist {
  const workspace = existsSync(cwd) ? realpathSync(cwd) : resolve(cwd);
  const dir = join(root, key(workspace));
  return {
    load() {
      if (!existsSync(dir)) return [];
      const jobs = new Map<string, Job>();
      for (const name of readdirSync(dir)) {
        if (!name.endsWith(".json")) continue;
        const job: Job = JSON.parse(readFileSync(join(dir, name), "utf8"));
        const previous = jobs.get(job.id);
        if (!previous || !isTerminalStatus(previous.status)) jobs.set(job.id, job);
      }
      return [...jobs.values()];
    },
    write(job) {
      mkdirSync(dir, { recursive: true, mode: 0o700 });
      const path = join(dir, key(job.id));
      const finalPath = path + ".final.json";
      if (existsSync(finalPath)) return JSON.parse(readFileSync(finalPath, "utf8")) as Job;
      const temp = join(dir, randomUUID() + ".tmp");
      writeFileSync(temp, JSON.stringify(job), { mode: 0o600, flag: "wx" });
      if (isTerminalStatus(job.status)) {
        // First terminal observation wins, even if an older poll finishes later.
        try {
          linkSync(temp, finalPath);
        } catch (error) {
          if ((error as NodeJS.ErrnoException).code !== "EEXIST") throw error;
          return JSON.parse(readFileSync(finalPath, "utf8")) as Job;
        } finally {
          unlinkSync(temp);
        }
      } else {
        renameSync(temp, path + ".json");
        if (existsSync(finalPath)) return JSON.parse(readFileSync(finalPath, "utf8")) as Job;
      }
    },
  };
}
