import { requestProtected, type Query } from '../api/client';
import { isApiError } from '../api/errors';
import { availability } from './availability';
import { adaptTotal, adaptActive, adaptTopApps, adaptScreenTime, adaptRegistration } from './adapters';
import { analyticsReducer, createDashboardState, type AnalyticsEvent } from './reducer';
import { queryKey } from './query-keys';
import { METRIC_IDS, type DraftFilter, type FilterValidation, type MetricId, type MetricPayload, type QuerySelection, type RequestIdentity, type SessionScope } from './types';

export interface MetricDefinition {
  path: string;
  query?: (selection: QuerySelection) => Query | undefined;
  adapt: (data: unknown, selection: QuerySelection) => MetricPayload;
}
// Se agregan únicamente adaptadores implementados y verificados en cada fase.
export const metricRegistry: Partial<Record<MetricId, MetricDefinition>> = {
  M1: { path: '/api/admin/analytics/users/total', adapt: adaptTotal },
  M2: { path: '/api/admin/analytics/users/active', adapt: adaptActive, query: (selection): Query | undefined => {
    if (selection.metricId !== 'M2') return undefined;
    return selection.filter.period === 'total' ? { period: 'total' }
      : { period: selection.filter.period, period_key: selection.filter.periodKey };
  } },
  M3: { path: '/api/admin/analytics/screen-time/age-range', adapt: adaptScreenTime, query: s => s.metricId === 'M3' ? { min_age: s.filter.minAge, max_age: s.filter.maxAge } : undefined },
  M5: { path: '/api/admin/analytics/registration-period', adapt: adaptRegistration, query: s => s.metricId === 'M5' ? { period: s.filter.period } : undefined },
  M4: { path: '/api/admin/analytics/apps/top5', adapt: adaptTopApps },
};
interface Options { client?: typeof requestProtected; registry?: typeof metricRegistry; now?: () => number }
interface InFlight { identity: RequestIdentity; controller: AbortController; promise: Promise<void> }

export function createAnalyticsStore(scope: SessionScope, sessionSignal: AbortSignal, options: Options = {}) {
  const client = options.client ?? requestProtected;
  const registry = options.registry ?? metricRegistry;
  const now = options.now ?? Date.now;
  let state = createDashboardState(scope);
  let destroyed = false;
  const listeners = new Set<() => void>();
  const inFlight = new Map<MetricId, InFlight>();
  const sequence = new Map<MetricId, number>();
  const done = Promise.resolve();
  function dispatch(event: AnalyticsEvent) {
    const next = analyticsReducer(state, event);
    if (next === state) return;
    state = next;
    listeners.forEach((listener) => listener());
  }
  function cancel(id: MetricId) {
    const previous = inFlight.get(id);
    inFlight.delete(id); // invalidación síncrona, antes del aborto o siguiente request
    previous?.controller.abort();
  }
  function start(selection: QuerySelection): Promise<void> {
    const id = selection.metricId;
    const definition = registry[id];
    if (destroyed || sessionSignal.aborted || !availability[id].enabled || !definition) return done;
    const key = queryKey(selection);
    const previous = inFlight.get(id);
    if (previous?.identity.queryKey === key && !previous.controller.signal.aborted) return previous.promise;
    cancel(id);
    const requestId = (sequence.get(id) ?? 0) + 1;
    sequence.set(id, requestId);
    const identity = { scope, metricId: id, queryKey: key, requestId };
    const controller = new AbortController();
    const current = () => !destroyed && !sessionSignal.aborted && !controller.signal.aborted && inFlight.get(id)?.identity === identity;
    // La microtarea permite registrar primero la Promise y los bindings de sesión de 001.
    const promise = Promise.resolve().then(async () => {
      if (!current()) return;
      try {
        const data = await client(definition.path, { query: definition.query?.(selection), signal: controller.signal, expectedGeneration: scope.generation });
        if (!current()) return;
        const payload = definition.adapt(data, selection);
        if (!current()) return;
        dispatch({ type: 'QUERY_SUCCESS', identity, payload, consultedAt: now() });
      } catch (error) {
        if (!current()) return;
        const kind = isApiError(error) ? error.kind : 'invalidResponse';
        if (kind === 'aborted' || kind === 'unauthorized') {
          dispatch({ type: 'QUERY_ABORTED', identity });
        } else {
          dispatch({ type: 'QUERY_ERROR', identity, errorKind: kind });
        }
      } finally {
        if (inFlight.get(id)?.identity === identity) inFlight.delete(id);
      }
    });
    inFlight.set(id, { identity, controller, promise });
    dispatch({ type: 'QUERY_STARTED', identity, selection });
    return promise;
  }
  function apply(selection: QuerySelection, draft?: DraftFilter): Promise<void> {
    const id = selection.metricId;
    if (destroyed || !availability[id].enabled) return done;
    const block = state.blocks[id];
    const unchanged = block.validation.valid && block.view.status !== 'invalidFilter' && block.view.status !== 'pendingFilter'
      && block.appliedSelection && queryKey(block.appliedSelection) === queryKey(selection);
    if (draft) dispatch({ type: 'AUTO_FILTER_UNCHANGED', metricId: id, draft });
    if (unchanged && block.view.status !== 'idle') return inFlight.get(id)?.promise ?? done;
    return start(selection);
  }
  function refresh(id: MetricId): Promise<void> {
    const block = state.blocks[id];
    if (!block.validation.valid || !block.appliedSelection || block.view.status === 'unavailable') return done;
    return start(block.appliedSelection);
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    METRIC_IDS.forEach(cancel);
    dispatch({ type: 'SESSION_CLEARED' });
  }
  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    ensureLoaded: (id: MetricId): Promise<void> => state.blocks[id].view.status === 'idle' ? refresh(id) : inFlight.get(id)?.promise ?? done,
    apply, refresh,
    refreshAll: () => Promise.allSettled(METRIC_IDS.map(refresh)),
    invalidate: (metricId: MetricId, draft: DraftFilter, validation: FilterValidation) => {
      if (destroyed || !availability[metricId].enabled) return;
      cancel(metricId);
      dispatch({ type: 'DRAFT_INVALID', metricId, draft, validation });
    },
    destroy,
  };
}
export type AnalyticsStore = ReturnType<typeof createAnalyticsStore>;
