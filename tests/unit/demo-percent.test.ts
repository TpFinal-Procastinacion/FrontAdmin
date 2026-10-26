import { describe, expect, it } from 'vitest';
import { formatPercent, formatPercentWithCount } from '../../src/analytics/demographics/percent';

describe('formatPercent', () => {
  it('hasta 2 decimales sin ceros finales, es-AR', () => {
    expect(formatPercent(80)).toBe('80 %');
    expect(formatPercent(33.33)).toBe('33,33 %');
    expect(formatPercent(100)).toBe('100 %');
  });
});

describe('formatPercentWithCount', () => {
  it('cantidad 0 → "0 %"', () => {
    expect(formatPercentWithCount(0, 0, 'twoDecimals')).toBe('0 %');
    expect(formatPercentWithCount(0, 5, 'unconfirmed')).toBe('0 %');
  });
  it('cantidad 1 con porcentaje 0 y regla twoDecimals → "Menos de 0,01 %"', () => {
    expect(formatPercentWithCount(1, 0, 'twoDecimals')).toBe('Menos de 0,01 %');
  });
  it('cantidad 1 con porcentaje 0 y regla unconfirmed → "0 %" sin inventar umbral', () => {
    expect(formatPercentWithCount(1, 0, 'unconfirmed')).toBe('0 %');
  });
  it('en cualquier otro caso usa formatPercent', () => {
    expect(formatPercentWithCount(4, 40, 'twoDecimals')).toBe('40 %');
    expect(formatPercentWithCount(1, 33.33, 'unconfirmed')).toBe('33,33 %');
  });
  it('roundingCause confirma la causa sin inventar precisión', () => {
    expect(formatPercentWithCount(1, 0, 'roundingCause')).toBe('0 % por redondeo');
    expect(formatPercentWithCount(0, 0, 'roundingCause')).toBe('0 %');
  });
});
