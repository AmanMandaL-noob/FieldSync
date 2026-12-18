import { FirebaseBackend } from '../src/firebase';
import { doc, setDoc } from 'firebase/firestore/lite';
import { Permanent } from '../src/sync';
import type { Visit } from '../src/visits';

jest.mock('../src/config', () => ({
  config: { apiKey: 'test', appId: 'test', projectId: 'test' },
}));
jest.mock('@react-native-async-storage/async-storage', () => ({}));
jest.mock('firebase/app', () => ({ getApps: () => [], initializeApp: () => ({}) }));
jest.mock('firebase/auth', () => ({
  initializeAuth: () => ({
    app: {},
    currentUser: { uid: 'agent' },
    authStateReady: async () => {},
  }),
  getReactNativePersistence: jest.fn(),
}));
jest.mock('firebase/firestore/lite', () => ({
  getFirestore: () => ({}),
  doc: jest.fn(() => 'ref'),
  setDoc: jest.fn(),
  serverTimestamp: () => 'server',
  Timestamp: { fromDate: (date: Date) => date.toISOString() },
}));
const visit = {
  id: 'same-id',
  created_at: '2026-01-01T10:00:00.000Z',
  shop_name: 'Test',
  outcome: 'Other',
  note: '',
} as Visit;
beforeEach(() => {
  jest.clearAllMocks();
});
test('Firebase adapter reuses in-flight writes and keeps creation time and path stable on retry', async () => {
  const backend = new FirebaseBackend();
  await backend.ready();
  let finish!: () => void;
  jest
    .mocked(setDoc)
    .mockReturnValueOnce(
      new Promise<void>((resolve) => {
        finish = resolve;
      }),
    )
    .mockResolvedValue(undefined);
  const first = backend.upload(visit);
  const second = backend.upload(visit);
  expect(setDoc).toHaveBeenCalledTimes(1);
  finish();
  await Promise.all([first, second]);
  await backend.upload(visit);
  expect(setDoc).toHaveBeenCalledTimes(2);
  for (const call of jest.mocked(doc).mock.calls)
    expect(call.slice(1)).toEqual(['users', 'agent', 'visits', visit.id]);
  for (const call of jest.mocked(setDoc).mock.calls)
    expect(call[1]).toEqual({
      id: visit.id,
      createdAt: visit.created_at,
      syncedAt: 'server',
      note: '',
      shopName: 'Test',
      outcome: 'Other',
    });
});
test('Firebase permission errors require intervention', async () => {
  const backend = new FirebaseBackend();
  await backend.ready();
  jest.mocked(setDoc).mockRejectedValueOnce({ code: 'permission-denied' });
  await expect(backend.upload(visit)).rejects.toBeInstanceOf(Permanent);
});
