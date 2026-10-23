import { describe, expect, it } from 'vitest';
import { readAverage, readCount } from '../../src/analytics/tasks-competencies/adapters/common';
import { isApiError } from '../../src/api/errors';

function expectInvalid(fn: () => unknown) {
  try {
    fn();
    throw new Error('se esperaba ApiError');
  } catch (error) {
    expect(isApiError(error)).toBe(true);
  }
}

describe('readCount', () => {
  it('acepta enteros seguros >= 0, incluido 4.0', () => {
    expect(readCount(4)).toBe(4);
    expect(readCount(4.0)).toBe(4);
    expect(readCount(0)).toBe(0);
  });
  it('rechaza decimales, negativos, strings, NaN y ausentes', () => {
    expectInvalid(() => readCount(4.5));
    expectInvalid(() => readCount(-1));
    expectInvalid(() => readCount(Number.NaN));
    expectInvalid(() => readCount('2'));
    expectInvalid(() => readCount(true));
    expectInvalid(() => readCount(undefined));
  });
});

describe('readAverage', () => {
  it('acepta number finito >= 0 y null', () => {
    expect(readAverage(0.6)).toBeCloseTo(0.6);
    expect(readAverage(0)).toBe(0);
    expect(readAverage(null)).toBeNull();
  });
  it('normaliza string numérica solo si allowNumericString', () => {
    expect(readAverage('0.6000000000000000', { allowNumericString: true })).toBeCloseTo(0.6);
    expectInvalid(() => readAverage('0.6'));
  });
  it('rechaza negativos, NaN, texto no numérico, booleano, objeto y ausente', () => {
    expectInvalid(() => readAverage(-1));
    expectInvalid(() => readAverage(Number.NaN));
    expectInvalid(() => readAverage('abc', { allowNumericString: true }));
    expectInvalid(() => readAverage(true));
    expectInvalid(() => readAverage({}));
    expectInvalid(() => readAverage(undefined));
  });
});
