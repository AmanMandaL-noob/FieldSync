import type { Visits, Visit } from './visits';
export interface Backend {
  ready(): Promise<void>;
  upload(visit: Visit): Promise<void>;
  subscribe?(notify: () => void): () => void;
}
export class Permanent extends Error {}
export const scenarios = ['Success', 'Failure', 'Timeout', 'Lost acknowledgment'] as const;
export class MockBackend implements Backend {
  scenario: (typeof scenarios)[number] = 'Success';
  latency = 450;
  records = new Set<string>();
  async ready() {}
  async upload(v: Visit) {
    const mode = this.scenario;
    await new Promise((resolve) => setTimeout(resolve, this.latency));
    if (mode === 'Failure') throw new Error('Simulated server failure.');
    if (mode === 'Timeout') return new Promise<void>(() => {});
    this.records.add(v.id);
    if (mode === 'Lost acknowledgment') throw new Error('Simulated lost acknowledgment.');
  }
}

export const delay = (failures: number) => Math.min(60, 2 ** Math.min(6, failures)) * 1000;

export async function limited<T>(work: Promise<T>, ms: number) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      work,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Confirmation timed out.')), ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

type Queue = Pick<Visits, 'eligible' | 'claim' | 'done' | 'fail' | 'next'>;
type Events = {
  refresh: () => void;
  busy: (value: boolean) => void;
  problem: (message: string) => void;
};
export class Sync {
  private active = false;
  private running = false;
  private queued = false;
  private manual = new Set<string>();
  private timer?: ReturnType<typeof setTimeout>;
  private connectionFailures = 0;
  private blocked = false;
  constructor(
    private repo: Queue,
    private backend: Backend,
    private events: Events,
    private timeout = 15000,
  ) {}
  setActive(value: boolean) {
    this.active = value;
    clearTimeout(this.timer);
    if (value) this.request();
  }
  request = (id?: string) => {
    if (id) {
      this.manual.add(id);
      this.blocked = false;
    }
    if (!this.active || this.blocked) return;
    this.queued = true;
    if (!this.running) void this.drain();
  };
  private schedule(ms: number) {
    clearTimeout(this.timer);
    if (this.active) this.timer = setTimeout(() => this.request(), Math.max(100, ms));
  }
  private async drain() {
    this.running = true;
    this.events.busy(true);
    try {
      while (this.active && this.queued) {
        clearTimeout(this.timer);
        this.queued = false;
        try {
          await limited(this.backend.ready(), this.timeout);
        } catch (e) {
          this.events.problem(
            e instanceof Permanent
              ? e.message
              : 'Could not reach the backend. Retrying automatically.',
          );
          this.blocked = e instanceof Permanent;
          if (!this.blocked) this.schedule(delay(++this.connectionFailures));
          break;
        }
        this.connectionFailures = 0;
        this.events.problem('');
        const manual = this.manual;
        this.manual = new Set();
        const rows = await this.repo.eligible(new Date().toISOString(), manual);
        for (const row of rows) {
          if (!this.active) break;
          const result = await this.repo.claim(row.id, new Date().toISOString());
          if (!result.changes) continue;
          this.events.refresh();
          try {
            await limited(this.backend.upload(row), this.timeout);
          } catch (e) {
            const next =
              e instanceof Permanent
                ? null
                : new Date(Date.now() + delay(row.retry_count + 1)).toISOString();
            const message = e instanceof Error ? e.message : 'Upload failed.';
            await this.repo.fail(row.id, message, next);
            this.events.refresh();
            this.events.problem(message);
            continue;
          }
          await this.repo.done(row.id, new Date().toISOString());
          this.events.refresh();
        }
        const next = await this.repo.next();
        if (next) this.schedule(Date.parse(next) - Date.now());
      }
    } catch {
      this.events.problem('Local queue error. Restart to recover interrupted visits.');
      this.schedule(60000);
    } finally {
      this.running = false;
      this.events.busy(false);
      this.events.refresh();
    }
  }
}
