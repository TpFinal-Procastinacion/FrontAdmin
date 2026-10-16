import { describe, expect, it } from 'vitest';
import { formatCount, formatMinutes, formatMonth, formatConsultedAt } from '../../src/analytics/formatters';
describe('formato español sin modificar las métricas', () => {
  it('miles y minutos con hasta un decimal', () => {
    expect(formatCount(12345)).toBe('12.345');
    expect(formatMinutes(45.26)).toBe('45,3');
    expect(formatMinutes(0)).toBe('0');
  });
  it('mes por componentes, sin convertir el bucket de zona', () => {
    expect(formatMonth('2026-01')).toBe('enero de 2026');
  });
  it('hora local con patrón exacto', () => {
    expect(formatConsultedAt(new Date(2026, 0, 2, 3, 4).getTime())).toBe('02/01/2026 03:04');
  });
});
