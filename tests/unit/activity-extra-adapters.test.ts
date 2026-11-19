import { describe, expect, it } from 'vitest';
import { adaptRegistration, adaptScreenTime } from '../../src/analytics/adapters';
const age = { metricId: 'M3', filter: { minAge: 10, maxAge: 15 } } as const;
const registrations = { metricId: 'M5', filter: { period: 'all' } } as const;
describe('contratos de tiempo de pantalla y registros', () => {
  it('conserva null y cero, y rechaza rangos ajenos y valores inválidos', () => {
    expect(adaptScreenTime({ age_range: '10-15', avg_minutes: null }, age)).toMatchObject({ avgMinutes: null });
    expect(adaptScreenTime({ age_range: '10-15', avg_minutes: 0 }, age)).toMatchObject({ avgMinutes: 0 });
    expect(() => adaptScreenTime({ age_range: '16-20', avg_minutes: 75 }, age)).toThrow();
    expect(() => adaptScreenTime({ age_range: '10-15', avg_minutes: '75' }, age)).toThrow();
  });
  it('ordena meses conservando sus conteos y acepta una serie vacía', () => {
    expect(adaptRegistration({ period: 'all', labels: ['2026-11', '2025-12'], values: [3, 7] }, registrations)).toMatchObject({ items: [{ month: '2025-12', users: 7 }, { month: '2026-11', users: 3 }] });
    expect(adaptRegistration({ period: 'all', labels: [], values: [] }, registrations)).toMatchObject({ items: [] });
  });
  it.each([
    { period: 'last_week', labels: [], values: [] },
    { period: 'all', labels: ['2026-13'], values: [1] },
    { period: 'all', labels: ['2026-01','2026-01'], values: [1,2] },
    { period: 'all', labels: ['2026-01'], values: [] },
    { period: 'all', labels: ['2026-01'], values: [-1] },
  ])('rechaza respuestas ambiguas o inválidas: %j', data => {
    expect(() => adaptRegistration(data, registrations)).toThrow();
  });
});
