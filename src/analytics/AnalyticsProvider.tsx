import { useEffect, useRef, useState, type ReactNode } from 'react';
import { useSession } from '../session/useSession';
import type { AuthenticatedSessionSnapshot } from '../session/machine';
import { AnalyticsContext } from './context';
import { createAnalyticsStore } from './queries';
import { scopeKey } from './query-keys';

function ScopedAnalytics({ snapshot, children }: { snapshot: AuthenticatedSessionSnapshot; children: ReactNode }) {
  const [store] = useState(() => createAnalyticsStore(snapshot, snapshot.sessionAbortSignal));
  const leases = useRef({ count: 0 });
  useEffect(() => {
    const lifetime = leases.current;
    lifetime.count++;
    const signal = snapshot.sessionAbortSignal;
    signal.addEventListener('abort', store.destroy, { once: true });
    if (signal.aborted) store.destroy();
    return () => {
      signal.removeEventListener('abort', store.destroy);
      lifetime.count--;
      // La resuscripción inmediata de StrictMode comparte el runtime; un desmontaje
      // real libera memoria y aborta. Las tarjetas nunca son dueñas de la sesión.
      queueMicrotask(() => { if (lifetime.count === 0) store.destroy(); });
    };
  }, [snapshot.sessionAbortSignal, store]);
  return <AnalyticsContext.Provider value={store}>{children}</AnalyticsContext.Provider>;
}

export function AnalyticsProvider({ children }: { children: ReactNode }) {
  const { snapshot } = useSession();
  if (snapshot.status !== 'authenticated') return null;
  // La key evita cualquier render de resultados del administrador/scope anterior.
  return <ScopedAnalytics key={scopeKey(snapshot)} snapshot={snapshot}>{children}</ScopedAnalytics>;
}
