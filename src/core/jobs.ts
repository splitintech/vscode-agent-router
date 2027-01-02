export type JobStatus = "queued" | "running" | "succeeded" | "failed" | "unknown" | "handed_off" | "cancelled";

export interface Job {
  id: string;
  peer: string;
  runtime: "local" | "cloud" | "ide";
  status: JobStatus;
  createdAt: string;
  updatedAt: string;
  url?: string;
  stdout?: string;
  stderr?: string;
  error?: string;
  prompt?: string;
  remoteId?: string;
  runId?: string;
}

export interface JobPersist {
  load(): Job[];
  save?(jobs: Job[]): void;
  write?(job: Job): Job | void;
}

const TERMINAL: JobStatus[] = ["succeeded", "failed", "handed_off", "cancelled"];

export function isTerminalStatus(status: JobStatus): boolean {
  return TERMINAL.includes(status);
}

export function newJobId(): string {
  return `ar-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

export function extractJobRef(text: string): { jobId?: string; url?: string } {
  const url = text.match(/https?:\/\/[^\s)]+/)?.[0];
  const cursorId = text.match(/bc-[a-zA-Z0-9]+/)?.[0];
  const session = text.match(/session_[a-zA-Z0-9]+/)?.[0] ?? text.match(/cse_[a-zA-Z0-9]+/)?.[0];
  return { jobId: cursorId || session, url };
}

export class JobStore {
  private jobs = new Map<string, Job>();

  constructor(private persist?: JobPersist) { this.reload(); }

  private reload(): void {
    for (const job of this.persist?.load() ?? []) {
      this.jobs.set(job.id, job);
    }
  }

  list(): Job[] {
    this.reload();
    return [...this.jobs.values()].reverse().sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  get(id: string): Job | undefined {
    this.reload();
    return this.jobs.get(id);
  }

  upsert(job: Job): Job {
    const saved = this.persist?.write?.(job) ?? job;
    this.jobs.set(saved.id, saved);
    if (!this.persist?.write) this.persist?.save?.([...this.jobs.values()]);
    return saved;
  }

  recordLaunch(input: {
    peer: string;
    runtime: Job["runtime"];
    prompt?: string;
    remoteId?: string;
    runId?: string;
    url?: string;
    stdout?: string;
    stderr?: string;
    error?: string;
    ok: boolean;
    status?: JobStatus;
  }): Job {
    const id = input.runId || input.remoteId || newJobId();
    const now = new Date().toISOString();
    return this.upsert({
      id,
      peer: input.peer,
      runtime: input.runtime,
      status: input.ok ? (input.status ?? "running") : "failed",
      createdAt: now,
      updatedAt: now,
      url: input.url,
      stdout: input.stdout,
      stderr: input.stderr,
      error: input.error,
      prompt: input.prompt,
      remoteId: input.remoteId,
      runId: input.runId,
    });
  }
}
