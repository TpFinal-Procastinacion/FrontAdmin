import { useEffect, useRef, useSyncExternalStore } from 'react';
import { useSession } from '../../session/useSession';
import { createDemoStore, demoScopeKey } from './store';

/**
 * Crea (o reutiliza) un store de "Demografía y dispositivos" atado a la
 * sesión autenticada vigente, igual que `useTasksCompetencies` de 003 pero
 * sin tocar esos archivos (módulo propio).
 */
export function useDemographics() {
  const { snapshot } = useSession();
  if (snapshot.status !== 'authenticated') throw new Error('useDemographics requiere sesión autenticada');
  const key = demoScopeKey(snapshot);
  const storeRef = useRef<{ key: string; store: ReturnType<typeof createDemoStore> } | null>(null);
  if (!storeRef.current || storeRef.current.key !== key) {
    storeRef.current?.store.destroy();
    storeRef.current = { key, store: createDemoStore(snapshot, snapshot.sessionAbortSignal) };
  }
  const store = storeRef.current.store;
  const leases = useRef({ count: 0 });
  useEffect(() => {
    const lifetime = leases.current;
    lifetime.count++;
    const signal = snapshot.sessionAbortSignal;
    const onAbort = () => store.destroy();
    signal.addEventListener('abort', onAbort, { once: true });
    if (signal.aborted) store.destroy();
    return () => {
      signal.removeEventListener('abort', onAbort);
      lifetime.count--;
      queueMicrotask(() => { if (lifetime.count === 0) store.destroy(); });
    };
  }, [snapshot.sessionAbortSignal, store]);
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { state, store };
}
