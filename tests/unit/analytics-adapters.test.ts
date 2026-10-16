import { describe, expect, it } from 'vitest';
import { record, count, minutes, adaptTotal, adaptActive, adaptTopApps } from '../../src/analytics/adapters';
import type { QuerySelection } from '../../src/analytics/types';
describe('validadores de respuestas unknown', () => {
  it.each([null, [], '5', undefined])('rechaza objeto inválido %s', (value) => {
    expect(() => record(value)).toThrow();
  });
  it.each([null, '5', true, -1, 4.5, Infinity, NaN, Number.MAX_SAFE_INTEGER + 1, undefined])('no transforma %s en conteo', (value) => {
    expect(() => count(value)).toThrow();
  });
  it('admite cero/entero y promedio decimal', () => {
    expect(count(0)).toBe(0);
    expect(count(4.0)).toBe(4);
    expect(minutes(4.5)).toBe(4.5);
    expect(() => minutes(null)).toThrow();
  });
});

describe('M1 usuarios registrados', () => {
  it.each([5, 0, 4.0])('acepta %s', (total_users) => {
    expect(adaptTotal({ total_users })).toEqual({ metricId: 'M1', totalUsers: total_users });
  });
  it.each([{}, { total_users: null }, { total_users: '5' }, { total_users: false }, { total_users: -1 }, { total_users: 4.5 }, { total_users: Infinity }, { total_users: Number.MAX_SAFE_INTEGER + 1 }])('rechaza %j', (body) => {
    expect(() => adaptTotal(body)).toThrow();
  });
});

describe('M2 eco exacto de selección', () => {
  const total: QuerySelection = { metricId: 'M2', filter: { period: 'total' } };
  const week: QuerySelection = { metricId: 'M2', filter: { period: 'week', periodKey: '2026-42' } };
  it('total admite ausencia de eco y period total con key null', () => {
    expect(adaptActive({ active_users: 0 }, total)).toMatchObject({ activeUsers: 0, filter: { period: 'total' } });
    expect(adaptActive({ active_users: 1, period: 'total', period_key: null }, total)).toMatchObject({ activeUsers: 1 });
  });
  it('otro período exige coincidencia exacta', () => {
    expect(adaptActive({ active_users: 2, period: 'week', period_key: '2026-42' }, week)).toMatchObject({ activeUsers: 2, filter: week.filter });
  });
  it.each([
    { active_users: 1 }, { active_users: 1, period: 'day', period_key: '2026-42' },
    { active_users: 1, period: 'week', period_key: '2026-41' },
    { active_users: '1', period: 'week', period_key: '2026-42' },
    { active_users: null, period: 'week', period_key: '2026-42' },
  ])('rechaza %j para semana', (body) => expect(() => adaptActive(body, week)).toThrow());
  it.each([{ active_users: 1, period: 'day' }, { active_users: 1, period: null }, { active_users: 1, period_key: '' }])('total rechaza metadatos contradictorios %j', (body) => expect(() => adaptActive(body, total)).toThrow());
});

describe('M4 top de apps sin reconstruir agregaciones', () => {
  it('vacío exige ambos arrays vacíos', () => {
    expect(adaptTopApps({ labels: [], values: [] })).toEqual({ metricId: 'M4', items: [] });
  });
  it('mantiene posiciones y orden, nombres repetidos y promedio decimal/cero', () => {
    expect(adaptTopApps({ labels: ['sin dato', 'Instagram', 'sin dato'], values: [45.25, 20, 0], percentages: null })).toEqual({ metricId: 'M4', items: [
      { sourceIndex: 0, label: 'No informado', avgMinutes: 45.25 },
      { sourceIndex: 1, label: 'Instagram', avgMinutes: 20 },
      { sourceIndex: 2, label: 'No informado', avgMinutes: 0 },
    ] });
  });
  it('admite hasta cinco categorías', () => {
    const payload = adaptTopApps({ labels: ['A', 'B', 'C', 'D', 'E'], values: [5, 4, 3, 2, 1] });
    expect(payload).toMatchObject({ metricId: 'M4', items: [{ label: 'A' }, { label: 'B' }, { label: 'C' }, { label: 'D' }, { label: 'E' }] });
  });
  it.each([
    {}, { labels: [], values: [0] }, { labels: ['A'], values: [] },
    { labels: 'A', values: [5] }, { labels: ['A'], values: ['5'] },
    { labels: ['A'], values: [null] }, { labels: ['A'], values: [-1] },
    { labels: ['A'], values: [Infinity] }, { labels: ['A'], values: [NaN] },
    { labels: [null], values: [0] }, { labels: [''], values: [0] }, { labels: ['   '], values: [0] },
    { labels: ['A', 'B', 'C', 'D', 'E', 'F'], values: [6, 5, 4, 3, 2, 1] },
    { labels: ['A'], values: [1], percentages: [100] },
  ])('rechaza serie inválida %j', (body) => expect(() => adaptTopApps(body)).toThrow());
});
