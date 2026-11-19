import { requestProtected } from '../../api/client';
import { isApiError } from '../../api/errors';
import { demoAvailability } from './availability';
import { demoResources, enabledSubscribers, resourceKey, scopedResourceKey, type DemoResourceRegistry } from './resources';
import {
  DEMO_BLOCK_IDS, toDemoErrorKind,
  type DemoAvailabilityRegistry, type DemoBlockId, type DemoBlockView,
  type DemoDashboardState, type DemoResourceId, type DemoSessionScope,
} from './types';

export function demoScopeKey(scope: DemoSessionScope): string {
  return JSON.stringify([scope.generation, scope.adminId, scope.timezone]);
}

export function createDemoDashboardState(scope: DemoSessionScope, availability: DemoAvailabilityRegistry = demoAvailability): DemoDashboardState {
  const blocks = {} as DemoDashboardState['blocks'];
  for (const metric of DEMO_BLOCK_IDS) {
    const entry = availability[metric];
    blocks[metric] = { metric, view: entry.enabled ? { kind: 'loading' } : { kind: 'unavailable', gates: entry.gates, message: entry.message } };
  }
  return { scope, blocks, filters: { country: null }, slots: {}, countryView: null };
}

type Success = Extract<DemoBlockView, { kind: 'ready' | 'empty' }>;
interface InFlight { requestId: number; controller: AbortController; promise: Promise<void> }
interface Options {
  client?: typeof requestProtected;
  now?: () => number;
  /** Inyección para pruebas de infraestructura; producción usa los registros versionados. */
  availability?: DemoAvailabilityRegistry;
  resources?: DemoResourceRegistry;
}

/** Memoria por scope y recurso; los slots descartan éxitos, errores y finally obsoletos. */
export function createDemoStore(scope: DemoSessionScope, sessionSignal: AbortSignal, options: Options = {}) {
  const client = options.client ?? requestProtected;
  const now = options.now ?? Date.now;
  const availability = options.availability ?? demoAvailability;
  const registry = options.resources ?? demoResources;
  let state = createDemoDashboardState(scope, availability);
  let destroyed = false;
  let sequence = 0;
  const listeners = new Set<() => void>();
  const inFlight = new Map<string, InFlight>();
  const successes = new Map<string, Success>();

  function setState(next: DemoDashboardState) {
    state = next;
    listeners.forEach((listener) => listener());
  }
  function setView(resource: DemoResourceId, metric: DemoBlockId, view: DemoBlockView) {
    if (resource.r === 'country-filtered') setState({ ...state, countryView: view });
    else setState({ ...state, blocks: { ...state.blocks, [metric]: { metric, view } } });
  }
  function blockResources(metric: DemoBlockId): DemoResourceId[] {
    if (metric === 'DD1') return [{ r: 'age-average' }];
    if (metric === 'DD2') return [{ r: 'gender' }];
    if (metric === 'DD4') return [{ r: 'device-brands' }];
    if (metric === 'DD3') return [{ r: 'country-global' }, ...(state.filters.country === null ? [] : [{ r: 'country-filtered' as const, country: state.filters.country }])];
    return [];
  }

  function load(resource: DemoResourceId, force = false): Promise<void> {
    const definition = registry[resource.r];
    if (destroyed || sessionSignal.aborted || !definition || enabledSubscribers(resource, availability, registry).length === 0) return Promise.resolve();
    if (resource.r === 'country-filtered' && resource.country !== state.filters.country) return Promise.resolve();
    const key = resourceKey(resource);
    const memoryKey = scopedResourceKey(scope, resource);
    const existing = inFlight.get(key);
    if (existing && !existing.controller.signal.aborted) return existing.promise;
    const previousSlot = state.slots[resource.r];
    if (!force && previousSlot?.activeKey === key) return Promise.resolve();
    if (previousSlot && previousSlot.activeKey !== key) {
      inFlight.get(previousSlot.activeKey)?.controller.abort();
      inFlight.delete(previousSlot.activeKey);
    }
    const requestId = ++sequence;
    state = { ...state, slots: { ...state.slots, [resource.r]: { activeKey: key, requestId } } };
    const previousSuccess = successes.get(memoryKey);
    if (!force && previousSuccess) {
      setView(resource, definition.block, previousSuccess);
      return Promise.resolve();
    }
    const controller = new AbortController();
    const current = () => !destroyed && !sessionSignal.aborted && !controller.signal.aborted
      && state.slots[resource.r]?.activeKey === key && state.slots[resource.r]?.requestId === requestId;
    const promise = Promise.resolve().then(async () => {
      if (!current()) return;
      try {
        const data = await client(definition.path, {
          ...(resource.r === 'country-filtered' ? { query: { country: resource.country } } : {}),
          signal: controller.signal, expectedGeneration: scope.generation,
        });
        if (!current()) return;
        const result = definition.adapt(data, resource);
        if (result.metric !== definition.block) throw new Error('Proyección incompatible');
        const consultedAt = now();
        const view: Success = 'rows' in result && result.rows.length === 0
          ? { kind: 'empty', consultedAt } : { kind: 'ready', result, consultedAt };
        successes.set(memoryKey, view);
        setView(resource, definition.block, view);
      } catch (error) {
        if (!current()) return;
        const kind = isApiError(error) ? error.kind : 'invalidResponse';
        if (kind === 'aborted' || kind === 'unauthorized') return;
        if ((kind === 'network' || kind === 'server') && previousSuccess) {
          const view: Success = { ...previousSuccess, stale: { reason: kind } };
          successes.set(memoryKey, view);
          setView(resource, definition.block, view);
        } else {
          successes.delete(memoryKey);
          setView(resource, definition.block, kind === 'invalidResponse'
            ? { kind: 'invalidResponse', retryable: true }
            : { kind: 'error', error: toDemoErrorKind(kind), retryable: true });
        }
      } finally {
        if (inFlight.get(key)?.requestId === requestId) inFlight.delete(key);
      }
    });
    inFlight.set(key, { requestId, controller, promise });
    setView(resource, definition.block, { kind: 'loading' });
    return promise;
  }

  function ensureLoaded(metric: DemoBlockId): Promise<void> {
    const resources = blockResources(metric);
    if (resources.length === 1) return load(resources[0]);
    return Promise.all(resources.map((resource) => load(resource))).then(() => {});
  }
  function refreshResource(resource: DemoResourceId): Promise<void> { return load(resource, true); }
  function retry(metric: DemoBlockId): Promise<void> {
    return Promise.all(blockResources(metric).map(refreshResource)).then(() => {});
  }
  function refreshAll(): Promise<void[]> {
    return Promise.all(DEMO_BLOCK_IDS.filter((metric) => availability[metric].enabled).flatMap(blockResources).map(refreshResource));
  }
  function applyCountry(country: string | null): Promise<void> {
    if (destroyed || sessionSignal.aborted || !availability.DD3.enabled || !registry['country-filtered']) return Promise.resolve();
    if (state.filters.country === country) return Promise.resolve();
    const slot = state.slots['country-filtered'];
    if (slot) {
      inFlight.get(slot.activeKey)?.controller.abort();
      inFlight.delete(slot.activeKey);
    }
    const slots = { ...state.slots };
    delete slots['country-filtered'];
    setState({ ...state, slots, filters: { country }, countryView: null });
    return country === null ? Promise.resolve() : load({ r: 'country-filtered', country });
  }
  function destroy() {
    if (destroyed) return;
    destroyed = true;
    sessionSignal.removeEventListener('abort', destroy);
    for (const { controller } of inFlight.values()) controller.abort();
    inFlight.clear();
    successes.clear();
    setState(createDemoDashboardState(scope, availability));
  }
  sessionSignal.addEventListener('abort', destroy, { once: true });
  if (sessionSignal.aborted) destroy();

  return {
    getSnapshot: () => state,
    subscribe: (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; },
    ensureLoaded, retry, refreshResource, refreshAll, applyCountry, destroy,
  };
}

export type DemoStore = ReturnType<typeof createDemoStore>;
