import { mode } from './config';
import { MongoBackend } from './mongo';
import { MockBackend, type Backend } from './sync';

export function createBackend(): Backend {
  if (mode === 'mongodb') return new MongoBackend();
  if (mode === 'mock') return new MockBackend();

  // Enable the commented Firebase block in .env to use this adapter.
  // Keep SDK module initialization out of MongoDB and Mock sessions.
  const { FirebaseBackend } = require('./firebase') as typeof import('./firebase');
  return new FirebaseBackend();
}
