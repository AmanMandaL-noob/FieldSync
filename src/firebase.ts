import AsyncStorage from '@react-native-async-storage/async-storage';
import { getApps, initializeApp } from 'firebase/app';
import * as Auth from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp, Timestamp } from 'firebase/firestore/lite';
import { config, invalidMode } from './config';
import { Backend, Permanent } from './sync';
import type { Visit } from './visits';

// Firebase exposes this export in the native bundle, but omits it from shared declarations.
const { getReactNativePersistence } = Auth as typeof Auth & {
  getReactNativePersistence: (storage: typeof AsyncStorage) => Auth.Persistence;
};

function translate(error: unknown): never {
  const code = String((error as { code?: string })?.code ?? '');
  if (
    [
      'permission-denied',
      'invalid-argument',
      'failed-precondition',
      'unauthenticated',
      'not-found',
      'auth/operation-not-allowed',
      'auth/invalid-api-key',
      'auth/app-not-authorized',
      'auth/configuration-not-found',
      'auth/user-disabled',
      'auth/admin-restricted-operation',
      'auth/invalid-credential',
    ].includes(code)
  )
    throw new Permanent(
      'Check Firebase configuration, anonymous sign-in and rules (' + code + '). Retry manually.',
    );
  throw new Error('Firebase could not confirm the request. Will retry.');
}
export class FirebaseBackend implements Backend {
  private auth?: Auth.Auth;
  private signIn?: Promise<void>;
  private notify?: () => void;
  private unsubscribe?: () => void;
  private writes = new Map<string, { started: number; work: Promise<void> }>();
  subscribe(notify: () => void) {
    this.notify = notify;
    this.watch();
    return () => {
      this.unsubscribe?.();
      this.unsubscribe = undefined;
      this.notify = undefined;
    };
  }
  private watch() {
    if (this.auth && this.notify && !this.unsubscribe)
      this.unsubscribe = Auth.onAuthStateChanged(this.auth, (user) => {
        if (user) this.notify?.();
      });
  }
  async ready() {
    if (invalidMode || !config.apiKey || !config.projectId || !config.appId)
      throw new Permanent('Check EXPO_PUBLIC_BACKEND and Firebase settings, then restart.');
    if (!this.auth) {
      try {
        const app = getApps().find((a) => a.name === '[DEFAULT]') ?? initializeApp(config);
        this.auth = Auth.initializeAuth(app, {
          persistence: getReactNativePersistence(AsyncStorage),
        });
        this.watch();
      } catch {
        throw new Permanent('Firebase initialization failed. Check settings and restart.');
      }
    }
    const auth = this.auth;
    this.signIn ??= auth
      .authStateReady()
      .then(async () => {
        if (!auth.currentUser) await Auth.signInAnonymously(auth);
      })
      .catch(translate)
      .finally(() => {
        this.signIn = undefined;
      });
    return this.signIn;
  }
  async upload(v: Visit) {
    const user = this.auth?.currentUser;
    if (!user || !this.auth) throw new Error('Waiting for anonymous sign-in.');
    const db = getFirestore(this.auth.app);
    const key = user.uid + '/' + v.id;
    const existing = this.writes.get(key);
    if (existing && Date.now() - existing.started < 60000) return existing.work;
    // The worker may time out before the HTTP request settles. Reuse it for up to a minute, then permit another write to the same document.
    const write = setDoc(doc(db, 'users', user.uid, 'visits', v.id), {
      id: v.id,
      shopName: v.shop_name,
      outcome: v.outcome,
      note: v.note,
      createdAt: Timestamp.fromDate(new Date(v.created_at)),
      syncedAt: serverTimestamp(),
    })
      .catch(translate)
      .finally(() => {
        if (this.writes.get(key)?.work === write) this.writes.delete(key);
      });
    this.writes.set(key, { started: Date.now(), work: write });
    return write;
  }
}
