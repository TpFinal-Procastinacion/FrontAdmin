import { describe, expect, it } from 'vitest';
import { adaptGender } from '../../src/analytics/demographics/adapters/distribution';
import { isApiError } from '../../src/api/errors';

function expectInvalid(fn: () => unknown) {
  try {
    fn();
    throw new Error('se esperaba ApiError');
  } catch (error) {
    expect(isApiError(error)).toBe(true);
  }
}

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
});
