import { requestProtected } from '../../api/client';
import { isApiError } from '../../api/errors';
import { tcAvailability } from './availability';
import { adaptTasksByStatus } from './adapters/tasks-by-status';
import { adaptTasksSummaryTC1, adaptTasksSummaryTC2 } from './adapters/tasks-summary';
import { adaptChallengesSummaryTC4, adaptChallengesSummaryTC5, adaptChallengesSummaryTC6 } from './adapters/challenges-summary';
import { resourceKey, resourcePath, resourceQuery } from './resources';
import {
  TC_METRIC_IDS,
  type ResourceId,
  type TcBlockView,
  type TcDashboardState,
  type TcFilters,
  type TcMetricId,
  type TcResult,
  type TcSessionScope,
} from './types';

function scopeKey(scope: TcSessionScope): string {
  return JSON.stringify([scope.generation, scope.adminId, scope.timezone]);
}

/** Recurso vigente de cada bloque habilitado, según los filtros actuales. */
function resourceFor(metric: TcMetricId, filters: TcFilters): ResourceId | null {
  switch (metric) {
    case 'TC1': return { r: 'tasks-summary', status: 'all' };
    case 'TC2': return { r: 'tasks-summary', status: filters.tc2 };
    case 'TC3': return { r: 'tasks-by-status', status: filters.tc3 };
    case 'TC4': case 'TC5': case 'TC6': return { r: 'challenges-summary' };
  }
}

function project(metric: TcMetricId, resource: ResourceId, data: unknown): TcResult {
  if (metric === 'TC1') return adaptTasksSummaryTC1(data);
  if (metric === 'TC2' && resource.r === 'tasks-summary' && resource.status !== 'all') return adaptTasksSummaryTC2(data, resource.status);
  if (metric === 'TC3' && resource.r === 'tasks-by-status') return adaptTasksByStatus(data, resource.status);
  if (metric === 'TC4') return adaptChallengesSummaryTC4(data);
  if (metric === 'TC5') return adaptChallengesSummaryTC5(data);
  if (metric === 'TC6') return adaptChallengesSummaryTC6(data);
  throw new Error(`Combinación inválida metric=${metric} resource=${resource.r}`);
}

export function createTcDashboardState(scope: TcSessionScope): TcDashboardState {
  const blocks = {} as TcDashboardState['blocks'];
  for (const metric of TC_METRIC_IDS) {
    const availability = tcAvailability[metric];
    blocks[metric] = {
      metric,
      view: availability.enabled ? { kind: 'loading' } : { kind: 'unavailable', gates: availability.gates, message: availability.message },
    };
  }
  return { scope, filters: { tc2: 'completed', tc3: 'all' }, blocks };
}

interface InFlight { requestId: number; controller: AbortController; subscribers: readonly TcMetricId[] }
interface Options { client?: typeof requestProtected; now?: () => number }

export function createTcStore(scope: TcSessionScope, sessionSignal: AbortSignal, options: Options = {}) {
  const client = options.client ?? requestProtected;
  const now = options.now ?? Date.now;
  let state = createTcDashboardState(scope);
  let destroyed = false;
  const listeners = new Set<() => void>();
  const inFlight = new Map<string, InFlight>();
  let sequence = 0;

  function setState(next: TcDashboardState) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function setBlockView(metric: TcMetricId, view: TcBlockView) {
    if (state.blocks[metric].view === view) return;
    setState({ ...state, blocks: { ...state.blocks, [metric]: { metric, view } } });
  }
  function enabledSubscribers(key: string): TcMetricId[] {
    return TC_METRIC_IDS.filter((metric) => {
      const availability = tcAvailability[metric];
      if (!availability.enabled) return false;
      const resource = resourceFor(metric, state.filters);
      return resource !== null && resourceKey(resource) === key;
    });
  }

  function load(resource: ResourceId): Promise<void> {
    const key = resourceKey(resource);
    const subscribers = enabledSubscribers(key);
    if (destroyed || sessionSignal.aborted || subscribers.length === 0) return Promise.resolve();
    const existing = inFlight.get(key);
    if (existing && !existing.controller.signal.aborted) return Promise.resolve();
    const requestId = ++sequence;
    const controller = new AbortController();
    inFlight.set(key, { requestId, controller, subscribers });
    subscribers.forEach((metric) => setBlockView(metric, { kind: 'loading' }));
    const current = () => !destroyed && !sessionSignal.aborted && inFlight.get(key)?.requestId === requestId;
    return Promise.resolve().then(async () => {
      if (!current()) return;
      try {
        const data = await client(resourcePath(resource), {
          query: resourceQuery(resource),
          signal: controller.signal,
          expectedGeneration: scope.generation,
        });
        if (!current()) return;
        const consultedAt = now();
        for (const metric of subscribers) {
          try {
            const result = project(metric, resource, data);
            const empty = result.metric === 'TC3' && result.rows.length === 0;
            setBlockView(metric, empty ? { kind: 'empty', consultedAt } : { kind: 'ready', result, consultedAt });
          } catch {
            setBlockView(metric, { kind: 'invalidResponse', retryable: true });
          }
        }
      } catch (error) {
        if (!current()) return;
        const kind = isApiError(error) ? error.kind : 'invalidResponse';
        if (kind === 'aborted' || kind === 'unauthorized') return;
        if (kind === 'invalidResponse') {
          subscribers.forEach((metric) => setBlockView(metric, { kind: 'invalidResponse', retryable: true }));
          return;
        }
        subscribers.forEach((metric) => {
          const previousView = state.blocks[metric].view;
          if ((kind === 'network' || kind === 'server') && previousView.kind === 'ready') {
            setBlockView(metric, { ...previousView, stale: { reason: kind } });
          } else {
            setBlockView(metric, { kind: 'error', error: kind, retryable: true });
          }
        });
      } finally {
        if (inFlight.get(key)?.requestId === requestId) inFlight.delete(key);
      }
    });
  }

  function ensureLoaded(metric: TcMetricId): Promise<void> {
    const availability = tcAvailability[metric];
    if (!availability.enabled) return Promise.resolve();
    const resource = resourceFor(metric, state.filters);
    if (!resource) return Promise.resolve();
    return load(resource);
  }

  function retry(metric: TcMetricId): Promise<void> {
    return ensureLoaded(metric);
  }

  function refreshAll(): Promise<void[]> {
    return Promise.all(
      TC_METRIC_IDS.filter((metric) => tcAvailability[metric].enabled).map((metric) => ensureLoaded(metric)),
    );
  }

  function setFilterTc2(group: TcFilters['tc2']): Promise<void> {
    if (state.filters.tc2 === group) return Promise.resolve();
    setState({ ...state, filters: { ...state.filters, tc2: group } });
    return ensureLoaded('TC2');
  }

  function setFilterTc3(filter: TcFilters['tc3']): Promise<void> {
    if (state.filters.tc3 === filter) return Promise.resolve();
    setState({ ...state, filters: { ...state.filters, tc3: filter } });
    return ensureLoaded('TC3');
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const { controller } of inFlight.values()) controller.abort();
    inFlight.clear();
    setState(createTcDashboardState(scope));
  }

  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    ensureLoaded,
    retry,
    refreshAll,
    setFilterTc2,
    setFilterTc3,
    destroy,
  };
}

export type TcStore = ReturnType<typeof createTcStore>;
export { scopeKey as tcScopeKey };
