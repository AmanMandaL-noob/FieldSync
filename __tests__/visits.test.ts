/** @jest-environment node */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { SQLiteDatabase } from 'expo-sqlite';
import { initialize, Visits } from '../src/visits';

const { DatabaseSync } = process.getBuiltinModule('node:sqlite') as typeof import('node:sqlite');

test('disk reopen recovers interrupted claims, preserves retry metadata and filters only the dashboard by day', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'fieldsync-'));
  const path = join(dir, 'test.db');
  let disk = new DatabaseSync(path);
  const adapter = {
    execAsync: async (sql: string) => disk.exec(sql),
    runAsync: async (sql: string, ...args: string[]) => disk.prepare(sql).run(...args),
    getAllAsync: async (sql: string, ...args: string[]) => disk.prepare(sql).all(...args),
    getFirstAsync: async (sql: string, ...args: string[]) => disk.prepare(sql).get(...args),
  } as unknown as SQLiteDatabase;
  try {
    await initialize(adapter);
    const repo = new Visits(adapter);
    const draft = { shop_name: "  O'Brien  ", outcome: 'Successful', note: ' hello ' } as const;
    await repo.create('old', draft);
    await repo.create('today', draft);
    disk.exec("UPDATE visits SET created_at='2020-01-01T00:00:00.000Z' WHERE id='old'");
    const now = new Date().toISOString();
    await repo.claim('old', now);
    await repo.claim('today', now);
    await repo.fail('today', 'timeout', '2099-01-01T00:00:00.000Z');
    disk.close();
    disk = new DatabaseSync(path);
    await initialize(adapter);
    const reopened = new Visits(adapter);
    const stats = await reopened.dashboard();
    expect(stats.waiting).toBe(2);
    expect(stats.today).toHaveLength(1);
    expect(stats.today[0]).toMatchObject({
      id: 'today',
      retry_count: 1,
      shop_name: "O'Brien",
      note: 'hello',
    });
    expect((await reopened.eligible(now, new Set())).map((v) => v.id)).toEqual(['old']);
    expect(await reopened.eligible(now, new Set(['today']))).toHaveLength(2);
    await reopened.done('old', now);
    expect((await reopened.dashboard()).waiting).toBe(1);
  } finally {
    disk.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
