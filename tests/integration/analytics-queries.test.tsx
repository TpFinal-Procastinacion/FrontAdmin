import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/errors';
import { createAnalyticsStore, type MetricDefinition } from '../../src/analytics/queries';
import type { QuerySelection } from '../../src/analytics/types';

const scope = { generation: 1, adminId: 7, timezone: 'America/Argentina/Buenos_Aires' };
const registry: Partial<Record<'M1' | 'M2', MetricDefinition>> = {
  M1: { path: '/total', adapt: (value) => ({ metricId: 'M1', totalUsers: value as number }) },
  M2: { path: '/active', adapt: (value, selection) => {
    if (selection.metricId !== 'M2') throw new Error('selección incorrecta');
    return { metricId: 'M2', activeUsers: value as number, filter: selection.filter };
  } },
};
function deferred() {
  let resolve!: (value: unknown) => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<unknown>((yes, no) => { resolve = yes; reject = no; });
  return { promise, resolve, reject };
}
function controlled() {
  const calls: ReturnType<typeof deferred>[] = [];
  const signal = new AbortController();
  const client = vi.fn(() => { const call = deferred(); calls.push(call); return call.promise; });
  const store = createAnalyticsStore(scope, signal.signal, { client, registry });
  return { store, calls, client, signal };
}
const day = (value: string): QuerySelection => ({ metricId: 'M2', filter: { period: 'day', periodKey: value } });

describe('coordinador: transporte controlado que puede ignorar abort', () => {
  it('registra inFlight síncronamente; ensure y acciones comparten request, después refrescan', async () => {
    const { store, calls, client } = controlled();
    const first = store.ensureLoaded('M1');
    expect(store.ensureLoaded('M1')).toBe(first);
    expect(store.refresh('M1')).toBe(first);
    await Promise.resolve();
    expect(client).toHaveBeenCalledTimes(1);
    calls[0].resolve(5); await first;
    await store.ensureLoaded('M1');
    expect(client).toHaveBeenCalledTimes(1);
    const next = store.refresh('M1'); await Promise.resolve();
    calls[1].resolve(6); await next;
    expect(client).toHaveBeenCalledTimes(2);
  });
  it('A→B→A: el finally viejo no borra el request nuevo ni alimenta memoria', async () => {
    const { store, calls } = controlled();
    const a = store.apply(day('2026-10-01')); await Promise.resolve();
    const b = store.apply(day('2026-10-02')); await Promise.resolve();
    const newA = store.apply(day('2026-10-01')); await Promise.resolve();
    calls[0].resolve(100); await a;
    expect(store.refresh('M2')).toBe(newA);
    calls[1].reject(new ApiError('server')); await b;
    calls[2].resolve(3); await newA;
    expect(store.getSnapshot().blocks.M2.view).toMatchObject({ status: 'ready', result: { payload: { activeUsers: 3 } } });
    expect(Object.keys(store.getSnapshot().successfulByKey)).toEqual(['M2:day:2026-10-01']);
  });
  it('20 cambios resueltos fuera de orden solo publican el último', async () => {
    const { store, calls } = controlled();
    const promises = [];
    for (let i = 1; i <= 20; i++) {
      promises.push(store.apply(day(`2026-09-${String(i).padStart(2, '0')}`)));
      await Promise.resolve();
    }
    calls[19].resolve(20); await promises[19];
    for (let i = 18; i >= 0; i--) {
      if (i % 2) calls[i].reject(new ApiError('network')); else calls[i].resolve(i);
    }
    await Promise.all(promises);
    expect(store.getSnapshot().blocks.M2.view).toMatchObject({ result: { payload: { activeUsers: 20 }, queryKey: 'M2:day:2026-09-20' } });
    expect(Object.keys(store.getSnapshot().successfulByKey)).toHaveLength(1);
  });
  it('un borrador inválido cancela y restaurar la misma clave crea otra consulta', async () => {
    const { store, calls } = controlled();
    const a = store.apply(day('2026-10-01')); await Promise.resolve();
    store.invalidate('M2', { metricId: 'M2', period: 'day', day: '', weekAnchorDay: '', month: '' }, { valid: false, field: 'day', message: 'Elegí una fecha' });
    expect(store.getSnapshot().blocks.M2.view.status).toBe('invalidFilter');
    await store.refresh('M2');
    const newA = store.apply(day('2026-10-01')); await Promise.resolve();
    calls[0].resolve(100); await a;
    calls[1].resolve(4); await newA;
    expect(store.getSnapshot().blocks.M2.view).toMatchObject({ result: { payload: { activeUsers: 4 } } });
  });
  it('misma semana conserva request y timestamp; desuscribir no cancela', async () => {
    const { store, calls, client } = controlled();
    const selection: QuerySelection = { metricId: 'M2', filter: { period: 'week', periodKey: '2026-42' } };
    const draft = { metricId: 'M2' as const, period: 'week' as const, day: '', month: '', weekAnchorDay: '2026-10-13' };
    const p = store.apply(selection, draft); await Promise.resolve();
    const unsubscribe = store.subscribe(() => {}); unsubscribe();
    expect(store.apply(selection, { ...draft, weekAnchorDay: '2026-10-14' })).toBe(p);
    calls[0].resolve(1); await p;
    const view = store.getSnapshot().blocks.M2.view;
    await store.apply(selection, draft);
    expect(store.getSnapshot().blocks.M2.view).toBe(view);
    expect(client).toHaveBeenCalledTimes(1);
  });
  it('solo network conserva éxito de la misma key; refresh nunca usa el de otra', async () => {
    const { store, calls } = controlled();
    const a = store.apply(day('2026-10-01')); await Promise.resolve(); calls[0].resolve(0); await a;
    const timestamp = store.getSnapshot().successfulByKey['M2:day:2026-10-01'].consultedAt;
    const refresh = store.refresh('M2'); await Promise.resolve(); calls[1].reject(new ApiError('network')); await refresh;
    expect(store.getSnapshot().blocks.M2.view).toMatchObject({ status: 'stale', result: { consultedAt: timestamp } });
    const b = store.apply(day('2026-10-02')); await Promise.resolve(); calls[2].reject(new ApiError('network')); await b;
    expect(store.getSnapshot().blocks.M2.view.status).toBe('error');
  });
  it('destruir borra memoria y descarta éxito/error tardíos', async () => {
    const { store, calls } = controlled();
    const p = store.ensureLoaded('M1'); await Promise.resolve();
    store.destroy(); calls[0].resolve(99); await p;
    expect(store.getSnapshot().successfulByKey).toEqual({});
    expect(store.getSnapshot().blocks.M1.activeRequest).toBeNull();
  });
  it('M3/M5 y métricas sin adaptador no consultan ni se activan por refresco', async () => {
    const { store, client } = controlled();
    await store.ensureLoaded('M3'); await store.refresh('M5'); await store.ensureLoaded('M4');
    expect(client).not.toHaveBeenCalled();
    expect(store.getSnapshot().blocks.M3.view.status).toBe('unavailable');
  });
  it('Actualizar repetido y Retry comparten las consultas vigentes de cada bloque', async () => {
    const { store, calls, client } = controlled();
    const first = store.refreshAll();
    const second = store.refreshAll();
    const retry = store.refresh('M1');
    await Promise.resolve();
    expect(client).toHaveBeenCalledTimes(2);
    calls[0].resolve(5); calls[1].resolve(1);
    await Promise.all([first, second, retry]);
    const next = store.refreshAll();
    await Promise.resolve();
    expect(client).toHaveBeenCalledTimes(4);
    calls[2].resolve(6); calls[3].resolve(2); await next;
  });
});
