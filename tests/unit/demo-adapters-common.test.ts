import { describe, expect, it } from 'vitest';
import { readAverage, readCount, readPercentage, readDistribution } from '../../src/analytics/demographics/adapters/common';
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
  it('rechaza decimales, negativos, strings, NaN, booleano y ausentes', () => {
    expectInvalid(() => readCount(4.5));
    expectInvalid(() => readCount(-1));
    expectInvalid(() => readCount(Number.NaN));
    expectInvalid(() => readCount('2'));
    expectInvalid(() => readCount(true));
    expectInvalid(() => readCount(undefined));
  });
});

describe('readPercentage', () => {
  it('acepta número finito en [0, 100]', () => {
    expect(readPercentage(0)).toBe(0);
    expect(readPercentage(100)).toBe(100);
    expect(readPercentage(33.33)).toBeCloseTo(33.33);
  });
  it('rechaza texto, fuera de rango, NaN y ausente', () => {
    expectInvalid(() => readPercentage('20'));
    expectInvalid(() => readPercentage(101));
    expectInvalid(() => readPercentage(-1));
    expectInvalid(() => readPercentage(Number.NaN));
    expectInvalid(() => readPercentage(undefined));
  });
});

describe('readAverage (con rango)', () => {
  it('acepta null, número en rango y string numérica si allowNumericString', () => {
    expect(readAverage(null, { range: [0, 120] })).toBeNull();
    expect(readAverage(24, { range: [0, 120] })).toBe(24);
    expect(readAverage('24.0000000000000000', { allowNumericString: true, range: [0, 120] })).toBeCloseTo(24);
  });
  it('rechaza fuera de rango, negativos, texto no numérico y NaN', () => {
    expectInvalid(() => readAverage(-3, { range: [0, 120] }));
    expectInvalid(() => readAverage(150, { range: [0, 120] }));
    expectInvalid(() => readAverage('abc', { allowNumericString: true, range: [0, 120] }));
    expectInvalid(() => readAverage(Number.NaN, { range: [0, 120] }));
  });
});

describe('readDistribution', () => {
  it('acepta labels/values/percentages de igual longitud, incluido vacío', () => {
    const rows = readDistribution({ labels: ['Hombre', 'Mujer'], values: [4, 1], percentages: [80, 20] });
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ sourceIndex: 0, raw: 'Hombre', count: 4, percentage: 80 });
    expect(readDistribution({ labels: [], values: [], percentages: [] })).toHaveLength(0);
  });
  it('acepta etiquetas repetidas como filas separadas por sourceIndex', () => {
    const rows = readDistribution({ labels: ['Argentina', 'argentina'], values: [1, 1], percentages: [50, 50] });
    expect(rows.map((r) => r.sourceIndex)).toEqual([0, 1]);
  });
  it('rechaza longitudes distintas, tipos incorrectos y porcentajes nulos', () => {
    expectInvalid(() => readDistribution({ labels: ['a'], values: [1, 2], percentages: [100] }));
    expectInvalid(() => readDistribution({ labels: [1], values: [1], percentages: [100] }));
    expectInvalid(() => readDistribution({ labels: ['a'], values: [1], percentages: null }));
    expectInvalid(() => readDistribution({ labels: ['a'], values: [-1], percentages: [100] }));
    expectInvalid(() => readDistribution({ labels: ['a'], values: ['2'], percentages: [100] }));
  });
  it('invalida si la coherencia conteo/porcentaje difiere en más de 0,01', () => {
    expectInvalid(() => readDistribution({ labels: ['a', 'b'], values: [1, 1], percentages: [90, 10] }));
  });
  it('no exige que la suma de porcentajes sea exactamente 100', () => {
    expect(() => readDistribution({ labels: ['a', 'b', 'c'], values: [1, 1, 1], percentages: [33.33, 33.33, 33.34] })).not.toThrow();
  });
});
