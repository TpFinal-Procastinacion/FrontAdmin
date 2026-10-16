import { describe, expect, it } from 'vitest';
import { createDashboardState, analyticsReducer } from '../../src/analytics/reducer';
import type { MetricPayload, QuerySelection, RequestIdentity, SessionScope } from '../../src/analytics/types';

const scope: SessionScope = { generation: 1, adminId: 2, timezone: 'America/Argentina/Buenos_Aires' };
const selection: QuerySelection = { metricId: 'M1' };
const identity: RequestIdentity = { scope, metricId: 'M1', queryKey: 'M1', requestId: 1 };
const loading = () => analyticsReducer(createDashboardState(scope), { type: 'QUERY_STARTED', identity, selection });
const success = () => analyticsReducer(loading(), { type: 'QUERY_SUCCESS', identity, payload: { metricId: 'M1', totalUsers: 0 }, consultedAt: 100 });

describe('estado analítico aislado por sesión y selección', () => {
  it('cero es un éxito; solo otro éxito vigente cambia la hora', () => {
    const state = success();
    expect(state.blocks.M1.view).toMatchObject({ status: 'ready', result: { outcome: 'value', consultedAt: 100 } });
    const started = analyticsReducer(state, { type: 'QUERY_STARTED', identity: { ...identity, requestId: 2 }, selection });
    const stale = analyticsReducer(started, { type: 'QUERY_ERROR', identity: { ...identity, requestId: 2 }, errorKind: 'network' });
    expect(stale.blocks.M1.view).toMatchObject({ status: 'stale', result: { consultedAt: 100, payload: { totalUsers: 0 } } });
  });
  it.each(['scope', 'queryKey', 'requestId'])('descarta éxito y error con %s obsoleto', (field) => {
    const old = { ...identity, [field]: field === 'scope' ? { ...scope, adminId: 9 } : field === 'queryKey' ? 'otra' : 99 };
    const state = loading();
    expect(analyticsReducer(state, { type: 'QUERY_SUCCESS', identity: old, payload: { metricId: 'M1', totalUsers: 8 }, consultedAt: 200 })).toBe(state);
    expect(analyticsReducer(state, { type: 'QUERY_ERROR', identity: old, errorKind: 'network' })).toBe(state);
  });
  it.each(['server', 'forbidden', 'invalidResponse', 'validation'] as const)('%s no presenta éxito guardado como fallback', (errorKind) => {
    const state = analyticsReducer(success(), { type: 'QUERY_STARTED', identity, selection });
    const failed = analyticsReducer(state, { type: 'QUERY_ERROR', identity, errorKind });
    expect(failed.blocks.M1.view).toMatchObject({ status: 'error', errorKind });
    expect(failed.successfulByKey.M1.consultedAt).toBe(100);
  });
  it.each(['DRAFT_INVALID', 'CUSTOM_RANGE_PENDING'] as const)('%s deja formulario sin request, con resultado anterior identificado', (type) => {
    const state = analyticsReducer(success(), { type, metricId: 'M1', draft: { metricId: 'M1' }, validation: { valid: false, message: 'Revisá el filtro', field: 'period' } });
    expect(state.blocks.M1.activeRequest).toBeNull();
    expect(state.blocks.M1.view).toMatchObject({ status: type === 'DRAFT_INVALID' ? 'invalidFilter' : 'pendingFilter', retainedPrevious: { consultedAt: 100 } });
  });
  it('no toma un éxito de otra clave al fallar la nueva', () => {
    const other: QuerySelection = { metricId: 'M2', filter: { period: 'day', periodKey: '2026-10-01' } };
    const id: RequestIdentity = { ...identity, metricId: 'M2', queryKey: 'M2:day:2026-10-01' };
    const started = analyticsReducer(success(), { type: 'QUERY_STARTED', identity: id, selection: other });
    expect(analyticsReducer(started, { type: 'QUERY_ERROR', identity: id, errorKind: 'network' }).blocks.M2.view.status).toBe('error');
  });
  it('vacío y null conservan significado y hora sin habilitar las métricas futuras', () => {
    for (const payload of [{ metricId: 'M4', items: [] }, { metricId: 'M3', avgMinutes: null, filter: { minAge: 10, maxAge: 15 } }] satisfies MetricPayload[]) {
      // Ejercicio aislado del reducer; no registra adaptadores ni habilita gates de producción.
      const initial = createDashboardState(scope);
      const chosen: QuerySelection = payload.metricId === 'M3' ? { metricId: 'M3', filter: payload.filter } : { metricId: 'M4' };
      initial.blocks[payload.metricId].view = { status: 'idle', selection: chosen };
      const id = { ...identity, metricId: payload.metricId, queryKey: payload.metricId };
      const state = analyticsReducer(initial, { type: 'QUERY_STARTED', identity: id, selection: chosen });
      const ready = analyticsReducer(state, { type: 'QUERY_SUCCESS', identity: id, payload, consultedAt: 10 });
      expect(ready.blocks[payload.metricId].view).toMatchObject({ result: { outcome: payload.metricId === 'M3' ? 'noData' : 'empty', consultedAt: 10 } });
      const refreshing = analyticsReducer(ready, { type: 'QUERY_STARTED', identity: { ...id, requestId: 2 }, selection: chosen });
      const stale = analyticsReducer(refreshing, { type: 'QUERY_ERROR', identity: { ...id, requestId: 2 }, errorKind: 'network' });
      expect(stale.blocks[payload.metricId].view).toMatchObject({ status: 'stale', result: { payload, consultedAt: 10, outcome: payload.metricId === 'M3' ? 'noData' : 'empty' } });
    }
  });
  it('limpia todos los éxitos al terminar sesión y rechaza respuestas pendientes', () => {
    const cleared = analyticsReducer(success(), { type: 'SESSION_CLEARED' });
    expect(cleared.successfulByKey).toEqual({});
    expect(analyticsReducer(cleared, { type: 'QUERY_SUCCESS', identity, payload: { metricId: 'M1', totalUsers: 5 }, consultedAt: 300 })).toBe(cleared);
  });
});
