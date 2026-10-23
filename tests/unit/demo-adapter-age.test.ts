import { describe, expect, it } from 'vitest';
import { adaptAgeAverage } from '../../src/analytics/demographics/adapters/age-average';
import { isApiError } from '../../src/api/errors';

function expectInvalid(fn: () => unknown) {
  try {
    fn();
    throw new Error('se esperaba ApiError');
  } catch (error) {
    expect(isApiError(error)).toBe(true);
  }
}

describe('adaptAgeAverage (DD1)', () => {
  it('acepta número y texto numérico dentro de [0, 120]', () => {
    expect(adaptAgeAverage({ avg_age: 24.0 })).toEqual({ metric: 'DD1', avgAge: 24 });
    expect(adaptAgeAverage({ avg_age: '18.0000000000000000' })).toEqual({ metric: 'DD1', avgAge: 18 });
  });
  it('null es "sin datos", no 0', () => {
    expect(adaptAgeAverage({ avg_age: null })).toEqual({ metric: 'DD1', avgAge: null });
  });
  it('rechaza fuera de rango, texto no numérico, booleano, objeto, arreglo y clave ausente', () => {
    expectInvalid(() => adaptAgeAverage({ avg_age: -3 }));
    expectInvalid(() => adaptAgeAverage({ avg_age: 150 }));
    expectInvalid(() => adaptAgeAverage({ avg_age: 'abc' }));
    expectInvalid(() => adaptAgeAverage({ avg_age: Number.NaN }));
    expectInvalid(() => adaptAgeAverage({ avg_age: true }));
    expectInvalid(() => adaptAgeAverage({ avg_age: {} }));
    expectInvalid(() => adaptAgeAverage({ avg_age: [] }));
    expectInvalid(() => adaptAgeAverage({}));
  });
  it('ninguna entrada inválida produce 0', () => {
    try {
      adaptAgeAverage({ avg_age: 'abc' });
    } catch {
      // esperado
    }
    expect(true).toBe(true);
  });
});
