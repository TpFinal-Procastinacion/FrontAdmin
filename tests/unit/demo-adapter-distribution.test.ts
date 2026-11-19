import { describe, expect, it } from 'vitest';
import { adaptGender, adaptDeviceBrands } from '../../src/analytics/demographics/adapters/distribution';
import { isApiError } from '../../src/api/errors';

function expectInvalid(fn: () => unknown) {
  try {
    fn();
    throw new Error('se esperaba ApiError');
  } catch (error) {
    expect(isApiError(error)).toBe(true);
  }
}

describe('adaptDeviceBrands (DD4)', () => {
  it('preserva marcas explicitas y nombra los datos ausentes sin inferencias', () => {
    const result = adaptDeviceBrands({ labels: ['Samsung', 'sin dato'], values: [3, 1], percentages: [75, 25] });
    expect(result.metric).toBe('DD4');
    if (result.metric === 'DD4') expect(result.rows.map(row => row.label)).toEqual(['Samsung', 'Sin marca informada']);
  });
  it('acepta vacio y rechaza porcentajes incorrectos o ausentes', () => {
    expect(adaptDeviceBrands({ labels: [], values: [], percentages: [] })).toEqual({ metric: 'DD4', rows: [] });
    expectInvalid(() => adaptDeviceBrands({ labels: ['Samsung'], values: [3], percentages: null }));
    expectInvalid(() => adaptDeviceBrands({ labels: ['Samsung'], values: [3], percentages: [75] }));
  });
});

describe('adaptGender (DD2)', () => {
  it('conjunto de referencia: Hombre 4 (40%), Mujer 3 (30%), No binario 1 (10%), sin dato 2 (20%)', () => {
    const result = adaptGender({
      labels: ['Hombre', 'Mujer', 'No binario', 'sin dato'],
      values: [4, 3, 1, 2],
      percentages: [40, 30, 10, 20],
    });
    expect(result.metric).toBe('DD2');
    if (result.metric === 'DD2') {
      expect(result.rows.map((r) => r.label)).toEqual(['Hombre', 'Mujer', 'No binario', 'No informado u otra respuesta']);
      expect(result.rows.map((r) => r.count)).toEqual([4, 3, 1, 2]);
    }
  });
  it('labels: [] es válido (vacío)', () => {
    const result = adaptGender({ labels: [], values: [], percentages: [] });
    expect(result).toEqual({ metric: 'DD2', rows: [] });
  });
  it('etiqueta desconocida se muestra tal como llega', () => {
    const result = adaptGender({ labels: ['Otra'], values: [1], percentages: [100] });
    if (result.metric === 'DD2') expect(result.rows[0].label).toBe('Otra');
  });
  it('rechaza respuestas incompatibles (longitudes distintas, tipos incorrectos)', () => {
    expectInvalid(() => adaptGender({ labels: ['a'], values: [1, 2], percentages: [100] }));
    expectInvalid(() => adaptGender({ labels: [1], values: [1], percentages: [100] }));
    expectInvalid(() => adaptGender(null));
  });
  it('acepta 99,99 y 100,01 (no exige suma exacta de 100)', () => {
    expect(() => adaptGender({ labels: ['a', 'b'], values: [1, 1], percentages: [49.995, 50.005] })).not.toThrow();
  });
  it('conserva etiquetas repetidas como filas separadas y su posición original', () => {
    const result = adaptGender({ labels: ['Otra', 'Otra'], values: [2, 1], percentages: [66.67, 33.33] });
    if (result.metric !== 'DD2') throw new Error('Resultado inesperado');
    expect(result.rows.map(({ sourceIndex, count }) => [sourceIndex, count])).toEqual([[0, 2], [1, 1]]);
  });
  it.each([-1, 1.5, '2', true, null, undefined, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1])('rechaza el conteo inválido %j sin proyectar filas parciales', (count) => {
    expectInvalid(() => adaptGender({ labels: ['Hombre', 'Mujer'], values: [1, count], percentages: [50, 50] }));
  });
  it.each([-1, 101, '20', null, undefined, NaN, Infinity])('rechaza el porcentaje inválido %j', (percentage) => {
    expectInvalid(() => adaptGender({ labels: ['Hombre'], values: [1], percentages: [percentage] }));
  });
  it.each([{}, { percentages: null }, { percentages: [] }])('porcentajes ausentes o incompatibles no son vacío legítimo: %j', (fields) => {
    expectInvalid(() => adaptGender({ labels: ['Hombre'], values: [1], ...fields }));
  });
  it('la coherencia ±0,01 es una defensa adicional (DP-4), no cambia el porcentaje recibido', () => {
    expectInvalid(() => adaptGender({ labels: ['Hombre', 'Mujer'], values: [1, 1], percentages: [40, 60] }));
    const result = adaptGender({ labels: ['Hombre', 'Mujer', 'No binario'], values: [1, 1, 1], percentages: [33.34, 33.34, 33.33] });
    if (result.metric !== 'DD2') throw new Error('Resultado inesperado');
    expect(result.rows.map(({ percentage }) => percentage)).toEqual([33.34, 33.34, 33.33]);
  });
});
