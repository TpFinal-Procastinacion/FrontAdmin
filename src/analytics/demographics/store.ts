import { requestProtected } from '../../api/client';
import { isApiError } from '../../api/errors';
import { demoAvailability } from './availability';
import { adaptAgeAverage } from './adapters/age-average';
import { adaptGender } from './adapters/distribution';
import { resourceKey, resourcePath } from './resources';
import {
  DEMO_BLOCK_IDS,
  toDemoErrorKind,
  type DemoBlockId,
  type DemoBlockView,
  type DemoDashboardState,
  type DemoResourceId,
  type DemoResult,
  type DemoSessionScope,
} from './types';

function scopeKey(scope: DemoSessionScope): string {
  return JSON.stringify([scope.generation, scope.adminId, scope.timezone]);
}

/** Recurso vigente de cada bloque habilitado (DD3/DD4 no tienen recurso). */
function resourceFor(metric: DemoBlockId): DemoResourceId | null {
  if (metric === 'DD1') return { r: 'age-average' };
  if (metric === 'DD2') return { r: 'gender' };
  return null;
}

function project(metric: DemoBlockId, data: unknown): DemoResult {
  if (metric === 'DD1') return adaptAgeAverage(data);
  if (metric === 'DD2') return adaptGender(data);
  throw new Error(`Métrica sin recurso: ${metric}`);
}

export function createDemoDashboardState(scope: DemoSessionScope): DemoDashboardState {
  const blocks = {} as DemoDashboardState['blocks'];
  for (const metric of DEMO_BLOCK_IDS) {
    const availability = demoAvailability[metric];
    blocks[metric] = {
      metric,
      view: availability.enabled ? { kind: 'loading' } : { kind: 'unavailable', gates: availability.gates, message: availability.message },
    };
  }
  return { scope, blocks };
}

interface InFlight { requestId: number; controller: AbortController; subscribers: readonly DemoBlockId[] }
interface Options { client?: typeof requestProtected; now?: () => number }

/**
 * Coordinador de "Demografía y dispositivos" (data-model §6, §7): mismo patrón
 * que `createTcStore` de 003, en un módulo propio sin tocar 002/003.
 */
export function createDemoStore(scope: DemoSessionScope, sessionSignal: AbortSignal, options: Options = {}) {
  const client = options.client ?? requestProtected;
  const now = options.now ?? Date.now;
  let state = createDemoDashboardState(scope);
  let destroyed = false;
  const listeners = new Set<() => void>();
  const inFlight = new Map<string, InFlight>();
  let sequence = 0;

  function setState(next: DemoDashboardState) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function setBlockView(metric: DemoBlockId, view: DemoBlockView) {
    if (state.blocks[metric].view === view) return;
    setState({ ...state, blocks: { ...state.blocks, [metric]: { metric, view } } });
  }
  function enabledSubscribers(key: string): DemoBlockId[] {
    return DEMO_BLOCK_IDS.filter((metric) => {
      const availability = demoAvailability[metric];
      if (!availability.enabled) return false;
      const resource = resourceFor(metric);
      return resource !== null && resourceKey(resource) === key;
    });
  }

  function load(resource: DemoResourceId): Promise<void> {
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
          signal: controller.signal,
          expectedGeneration: scope.generation,
        });
        if (!current()) return;
        const consultedAt = now();
        for (const metric of subscribers) {
          try {
            const result = project(metric, data);
            const empty = result.metric === 'DD2' && result.rows.length === 0;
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
        const demoKind = toDemoErrorKind(kind);
        subscribers.forEach((metric) => {
          const previousView = state.blocks[metric].view;
          if ((demoKind === 'network' || demoKind === 'server') && previousView.kind === 'ready') {
            setBlockView(metric, { ...previousView, stale: { reason: demoKind } });
          } else {
            setBlockView(metric, { kind: 'error', error: demoKind, retryable: true });
          }
        });
      } finally {
        if (inFlight.get(key)?.requestId === requestId) inFlight.delete(key);
      }
    });
  }

  function ensureLoaded(metric: DemoBlockId): Promise<void> {
    const availability = demoAvailability[metric];
    if (!availability.enabled) return Promise.resolve();
    const resource = resourceFor(metric);
    if (!resource) return Promise.resolve();
    return load(resource);
  }

  function retry(metric: DemoBlockId): Promise<void> {
    return ensureLoaded(metric);
  }

  function refreshAll(): Promise<void[]> {
    return Promise.all(
      DEMO_BLOCK_IDS.filter((metric) => demoAvailability[metric].enabled).map((metric) => ensureLoaded(metric)),
    );
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    for (const { controller } of inFlight.values()) controller.abort();
    inFlight.clear();
    setState(createDemoDashboardState(scope));
  }

  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    ensureLoaded,
    retry,
    refreshAll,
    destroy,
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
export { scopeKey as demoScopeKey };
