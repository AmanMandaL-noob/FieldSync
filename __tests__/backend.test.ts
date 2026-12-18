import { readFileSync } from 'node:fs';
import { parseEnv } from 'node:util';

const template = readFileSync('.env.example', 'utf8');
const firebaseEnabled = template
  .replace(/^EXPO_PUBLIC_BACKEND=mongodb$/m, '# EXPO_PUBLIC_BACKEND=mongodb')
  .replace(/^# (EXPO_PUBLIC_(?:BACKEND=firebase|FIREBASE_))/gm, '$1');

test.each([
  ['fresh clone', undefined, 'mock'],
  ['example file', parseEnv(template).EXPO_PUBLIC_BACKEND, 'mongodb'],
  ['uncommented Firebase block', parseEnv(firebaseEnabled).EXPO_PUBLIC_BACKEND, 'firebase'],
])('%s selects %s without starting another adapter', (_label, setting, expected) => {
  const original = process.env.EXPO_PUBLIC_BACKEND;
  const loaded = jest.fn();
  try {
    if (setting === undefined) delete process.env.EXPO_PUBLIC_BACKEND;
    else process.env.EXPO_PUBLIC_BACKEND = setting;
    jest.isolateModules(() => {
      jest.doMock('../src/firebase', () => {
        loaded();
        return { FirebaseBackend: class FirebaseBackend {} };
      });
      const { createBackend } = require('../src/backend') as typeof import('../src/backend');
      const backend = createBackend();
      expect(backend.constructor.name).toBe(
        expected === 'firebase'
          ? 'FirebaseBackend'
          : expected === 'mongodb'
            ? 'MongoBackend'
            : 'MockBackend',
      );
      expect(loaded).toHaveBeenCalledTimes(expected === 'firebase' ? 1 : 0);
    });
  } finally {
    jest.dontMock('../src/firebase');
    if (original === undefined) delete process.env.EXPO_PUBLIC_BACKEND;
    else process.env.EXPO_PUBLIC_BACKEND = original;
  }
});
