import { describe, expect, it } from 'vitest';
import { formatAverageAge, formatCount, formatConsultedAt } from '../../src/analytics/demographics/formatters';

describe('formatAverageAge', () => {
  it('muestra 1 decimal fijo, es-AR', () => {
    expect(formatAverageAge(24)).toBe('24,0');
    expect(formatAverageAge(18.5)).toBe('18,5');
  });
});

describe('formatCount', () => {
  it('formatea enteros sin decimales, es-AR', () => {
    expect(formatCount(4)).toBe('4');
    expect(formatCount(0)).toBe('0');
  });
});

describe('formatConsultedAt', () => {
  it('formatea DD/MM/AAAA HH:MM', () => {
    const timestamp = new Date(2026, 9, 23, 15, 26).getTime();
    expect(formatConsultedAt(timestamp)).toBe('23/10/2026 15:26');
  });
});
