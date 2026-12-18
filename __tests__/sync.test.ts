import { Sync, MockBackend, delay, Permanent } from '../src/sync';
import type { Visit } from '../src/visits';
import { dayBounds } from '../src/visits';

function setup(ids = ['yesterday']) {
  const rows = ids.map(
    (id) =>
      ({ id, created_at: '2020-01-01T12:00:00Z', sync_status: 'pending', retry_count: 0 }) as Visit,
  );
  const backend = new MockBackend();
  backend.latency = 10;
  const upload = jest.spyOn(backend, 'upload');
  const find = (id: string) => rows.find((v) => v.id === id)!;
  const repo = {
    eligible: async (now: string, manual: Set<string>) =>
      rows.filter(
        (v) =>
          v.sync_status === 'pending' ||
          (v.sync_status === 'failed' &&
            (manual.has('*') || manual.has(v.id) || (!!v.next_retry_at && v.next_retry_at <= now))),
      ),
    next: async () => rows.flatMap((v) => (v.next_retry_at ? [v.next_retry_at] : [])).sort()[0],
    claim: async (id: string) => {
      find(id).sync_status = 'syncing';
      return { changes: 1, lastInsertRowId: 0 };
    },
    fail: async (id: string, msg: string, next: string | null) => {
      const v = find(id);
      v.retry_count++;
      v.next_retry_at = next;
      v.sync_status = 'failed';
      return { changes: 1, lastInsertRowId: 0 };
    },
    done: async (id: string) => {
      find(id).sync_status = 'synced';
      find(id).next_retry_at = null;
      return { changes: 1, lastInsertRowId: 0 };
    },
  };
  const sync = new Sync(
    repo,
    backend,
    { busy: jest.fn(), refresh: jest.fn(), problem: jest.fn() },
    100,
  );
  return { sync, rows, backend, upload };
}
beforeEach(() => {
  jest.useFakeTimers();
});
afterEach(() => {
  jest.clearAllTimers();
  jest.useRealTimers();
});
test('retains offline backlog and waits for acknowledgment even for older visits', async () => {
  const { sync, rows, upload } = setup();
  sync.setActive(false);
  sync.request();
  expect(upload).not.toHaveBeenCalled();
  sync.setActive(true);
  await jest.advanceTimersByTimeAsync(5);
  expect(rows[0].sync_status).toBe('syncing');
  await jest.advanceTimersByTimeAsync(5);
  expect(rows[0].sync_status).toBe('synced');
});
test('lost acknowledgment retries the same document after backoff', async () => {
  const { sync, rows, backend, upload } = setup();
  backend.scenario = 'Lost acknowledgment';
  sync.setActive(true);
  await jest.advanceTimersByTimeAsync(11);
  expect(rows[0].sync_status).toBe('failed');
  backend.scenario = 'Success';
  await jest.advanceTimersByTimeAsync(1998);
  expect(upload).toHaveBeenCalledTimes(1);
  await jest.advanceTimersByTimeAsync(12);
  expect(rows[0].sync_status).toBe('synced');
  expect(backend.records.size).toBe(1);
  expect(upload).toHaveBeenCalledTimes(2);
});
test('coalesces concurrent triggers and picks up new work', async () => {
  const { sync, rows, upload } = setup();
  sync.setActive(true);
  await jest.advanceTimersByTimeAsync(3);
  rows.push({ ...rows[0], id: 'later', sync_status: 'pending' });
  sync.request();
  sync.request();
  await jest.advanceTimersByTimeAsync(25);
  expect(upload).toHaveBeenCalledTimes(2);
  expect(rows.every((v) => v.sync_status === 'synced')).toBe(true);
});
test('permanent failure does not block the next row or retry until requested', async () => {
  const { sync, rows, upload } = setup(['a', 'b']);
  upload.mockRejectedValueOnce(new Permanent('Denied'));
  sync.setActive(true);
  await jest.advanceTimersByTimeAsync(65000);
  expect(rows.map((v) => v.sync_status)).toEqual(['failed', 'synced']);
  sync.request('a');
  await jest.advanceTimersByTimeAsync(12);
  expect(rows[0].sync_status).toBe('synced');
});
test('a timeout remains retryable and can be retried manually', async () => {
  const { sync, rows, backend } = setup();
  backend.scenario = 'Timeout';
  sync.setActive(true);
  await jest.advanceTimersByTimeAsync(101);
  expect(rows[0].retry_count).toBe(1);
  backend.scenario = 'Success';
  sync.request('*');
  await jest.advanceTimersByTimeAsync(12);
  expect(rows[0].sync_status).toBe('synced');
});
test('caps the retry schedule', () =>
  expect([1, 2, 3, 4, 5, 6, 7].map(delay)).toEqual([2000, 4000, 8000, 16000, 32000, 60000, 60000]));
test('calendar boundaries roll over local midnight', () =>
  expect(dayBounds(new Date(2025, 11, 31, 23, 59))).toEqual([
    new Date(2025, 11, 31).toISOString(),
    new Date(2026, 0, 1).toISOString(),
  ]));
