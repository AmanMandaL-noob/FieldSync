import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { AppState } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { randomUUID } from 'expo-crypto';
import { useSQLiteContext } from 'expo-sqlite';
import { createBackend } from './backend';
import { mode } from './config';
import { Visits, Draft } from './visits';
import { Sync } from './sync';

function useController() {
  const db = useSQLiteContext();
  const repo = useMemo(() => new Visits(db), [db]);
  const [data, setData] = useState<Awaited<ReturnType<Visits['dashboard']>>>();
  const [connected, setConnected] = useState(false),
    [offline, setOffline] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState !== 'background');
  const [busy, setBusy] = useState(false),
    [problem, setProblem] = useState(''),
    [error, setError] = useState('');
  const [toast, setToast] = useState('');
  const [backend] = useState(createBackend);
  const generation = useRef(0);
  const refresh = useCallback(() => {
    const current = ++generation.current;
    repo
      .dashboard()
      .then((result) => {
        if (generation.current === current) {
          setData(result);
          setError('');
        }
      })
      .catch(() => {
        if (generation.current === current) setError('Could not read local visits.');
      });
  }, [repo]);
  const engine = useMemo(
    () => new Sync(repo, backend, { refresh, busy: setBusy, problem: setProblem }),
    [repo, backend, refresh],
  );
  const online = connected && !offline;
  const toastTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = (message: string) => {
    clearTimeout(toastTimer.current);
    setToast(message);
    toastTimer.current = setTimeout(() => setToast(''), 2700);
  };
  useEffect(() => {
    const network = NetInfo.addEventListener((state) =>
      setConnected(
        state.isConnected === true && (mode === 'mongodb' || state.isInternetReachable !== false),
      ),
    );
    const app = AppState.addEventListener('change', (state) => setForeground(state === 'active'));
    const auth = backend.subscribe?.(() => engine.request());
    return () => {
      network();
      app.remove();
      auth?.();
      clearTimeout(toastTimer.current);
    };
  }, [engine, backend]);
  useEffect(() => {
    engine.setActive(online && foreground);
    return () => engine.setActive(false);
  }, [online, foreground, engine]);
  useEffect(() => {
    if (!foreground) return;
    let timer: ReturnType<typeof setTimeout>;
    function rollover() {
      refresh();
      const midnight = new Date();
      midnight.setHours(24, 0, 0, 50);
      timer = setTimeout(rollover, Math.max(100, midnight.getTime() - Date.now()));
    }
    rollover();
    return () => clearTimeout(timer);
  }, [foreground, refresh]);
  async function save(draft: Draft) {
    await repo.create(randomUUID(), draft);
    show('Visit saved safely.');
    refresh();
    engine.request();
  }
  function trigger(id: string) {
    if (!online) {
      show('Offline. Retry queued for reconnection.');
    } else if (!data?.waiting && !problem) show('All visits are up to date.');
    engine.request(id);
  }
  return {
    data,
    mode,
    online,
    connected,
    offline,
    setOffline,
    backend,
    busy,
    error,
    problem,
    save,
    trigger,
    refresh,
    toast,
  };
}
const Field = React.createContext<ReturnType<typeof useController> | null>(null);
export function Provider({ children }: React.PropsWithChildren) {
  return <Field.Provider value={useController()}>{children}</Field.Provider>;
}
export function useField() {
  return React.useContext(Field)!;
}
