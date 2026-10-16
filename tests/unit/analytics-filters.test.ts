import { describe, expect, it } from 'vitest';
import { activeDraft, validateActiveDraft, isoWeekKey, validISOWeek, describeActiveFilter } from '../../src/analytics/filters';
const now = new Date(2027, 0, 1, 12);
describe('filtros M2 de calendario', () => {
  it('total no genera period_key', () => {
    expect(validateActiveDraft(activeDraft(now), now)).toEqual({ valid: true, selection: { metricId: 'M2', filter: { period: 'total' } } });
  });
  it.each(['2026-02-29', '2026-04-31', '', '2026-13-01', '2026-1-01', '2027-01-02'])('rechaza día inválido/futuro %s', (day) => {
    expect(validateActiveDraft({ ...activeDraft(now), period: 'day', day }, now).valid).toBe(false);
  });
  it('admite bisiesto y día actual', () => {
    for (const day of ['2024-02-29', '2027-01-01']) expect(validateActiveDraft({ ...activeDraft(now), period: 'day', day }, now).valid).toBe(true);
  });
  it('valida meses y permite el actual', () => {
    for (const month of ['', '2026-00', '2026-13', '2027-02']) expect(validateActiveDraft({ ...activeDraft(now), period: 'month', month }, now).valid).toBe(false);
    expect(validateActiveDraft({ ...activeDraft(now), period: 'month', month: '2027-01' }, now).valid).toBe(true);
  });
  it('año ISO y semanas realmente existentes, sin letra W', () => {
    expect(isoWeekKey('2027-01-01')).toBe('2026-53');
    expect(isoWeekKey('2026-10-13')).toBe('2026-42');
    expect(isoWeekKey('2026-10-14')).toBe('2026-42');
    expect(validISOWeek('2026-53')).toBe(true);
    expect(validISOWeek('2025-53')).toBe(false);
    expect(validISOWeek('2026-W42')).toBe(false);
    expect(validISOWeek('2026-00')).toBe(false);
  });
  it('semana actual válida; futura rechazada', () => {
    expect(validateActiveDraft({ ...activeDraft(now), period: 'week', weekAnchorDay: '2026-12-31' }, now)).toMatchObject({ valid: true, selection: { filter: { periodKey: '2026-53' } } });
    expect(validateActiveDraft({ ...activeDraft(now), period: 'week', weekAnchorDay: '2027-01-04' }, now).valid).toBe(false);
  });
  it('rótulo explícito incluye límites lunes-domingo de otro año calendario', () => {
    expect(describeActiveFilter({ period: 'week', periodKey: '2026-53' })).toBe('Semana 53 de 2026 (28/12/2026 al 03/01/2027)');
  });
});
