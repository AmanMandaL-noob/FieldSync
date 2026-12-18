import type { SQLiteDatabase } from 'expo-sqlite';

export const outcomes = [
  'Successful',
  'Follow-up required',
  'Not interested',
  'Shop closed',
  'Other',
] as const;
export type Draft = { shop_name: string; outcome: (typeof outcomes)[number]; note: string };
export type Visit = Draft & {
  id: string;
  created_at: string;
  sync_status: 'pending' | 'syncing' | 'synced' | 'failed';
  retry_count: number;
  next_retry_at: string | null;
  last_error: string | null;
  synced_at: string | null;
};

export function dayBounds(now: Date) {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const end = new Date(start);
  end.setDate(end.getDate() + 1);
  return [start.toISOString(), end.toISOString()] as const;
}

export async function initialize(db: SQLiteDatabase) {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = FULL;
    CREATE TABLE IF NOT EXISTS visits (
      id TEXT PRIMARY KEY NOT NULL,
      shop_name TEXT NOT NULL,
      outcome TEXT NOT NULL,
      note TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      sync_status TEXT NOT NULL DEFAULT 'pending'
        CHECK(sync_status IN ('pending','syncing','synced','failed')),
      retry_count INTEGER NOT NULL DEFAULT 0,
      last_attempt_at TEXT,
      next_retry_at TEXT,
      last_error TEXT,
      synced_at TEXT,
      photo_uri TEXT,
      remote_photo_url TEXT
    );
    CREATE INDEX IF NOT EXISTS visits_date ON visits(created_at);
    CREATE INDEX IF NOT EXISTS visits_queue ON visits(sync_status,next_retry_at);
    UPDATE visits SET sync_status='pending', next_retry_at=NULL WHERE sync_status='syncing';
  `);
}

export class Visits {
  constructor(private db: SQLiteDatabase) {}
  create(id: string, d: Draft) {
    return this.db.runAsync(
      'INSERT INTO visits(id,shop_name,outcome,note,created_at) VALUES(?,?,?,?,?)',
      id,
      d.shop_name.trim(),
      d.outcome,
      d.note.trim(),
      new Date().toISOString(),
    );
  }
  async dashboard() {
    const today = await this.db.getAllAsync<Visit>(
      'SELECT * FROM visits WHERE created_at>=? AND created_at<? ORDER BY created_at DESC,rowid DESC',
      ...dayBounds(new Date()),
    );
    const stats = await this.db.getFirstAsync<{ waiting: number; last: string | null }>(`
      SELECT count(*) FILTER (WHERE sync_status!='synced') AS waiting,max(synced_at) AS last FROM visits`);
    return {
      today,
      synced: today.filter((v) => v.sync_status === 'synced').length,
      waiting: stats?.waiting ?? 0,
      last: stats?.last ?? null,
    };
  }
  eligible(now: string, manual: Set<string>) {
    return this.db.getAllAsync<Visit>(
      `SELECT * FROM visits WHERE sync_status='pending' OR
      (sync_status='failed' AND (next_retry_at<=? OR ?=1 OR id IN (SELECT value FROM json_each(?)))) ORDER BY created_at`,
      now,
      manual.has('*') ? 1 : 0,
      JSON.stringify([...manual]),
    );
  }
  async next() {
    return (
      await this.db.getFirstAsync<{ due: string | null }>(
        "SELECT min(next_retry_at) AS due FROM visits WHERE sync_status='failed'",
      )
    )?.due;
  }
  claim(id: string, now: string) {
    return this.db.runAsync(
      "UPDATE visits SET sync_status='syncing',last_attempt_at=?,next_retry_at=NULL,last_error=NULL WHERE id=? AND sync_status IN ('pending','failed')",
      now,
      id,
    );
  }
  done(id: string, now: string) {
    return this.db.runAsync(
      "UPDATE visits SET sync_status='synced',synced_at=?,last_error=NULL,next_retry_at=NULL WHERE id=?",
      now,
      id,
    );
  }
  fail(id: string, message: string, next: string | null) {
    return this.db.runAsync(
      "UPDATE visits SET sync_status='failed',retry_count=retry_count+1,last_error=?,next_retry_at=? WHERE id=?",
      message,
      next,
      id,
    );
  }
}
