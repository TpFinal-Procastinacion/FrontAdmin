import { useContext, useSyncExternalStore } from 'react';
import { AnalyticsContext } from './context';
export function useAnalytics() {
  const store = useContext(AnalyticsContext);
  if (!store) throw new Error('Falta AnalyticsProvider');
  const state = useSyncExternalStore(store.subscribe, store.getSnapshot);
  return { state, store };
}
