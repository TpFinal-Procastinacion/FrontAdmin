import { describe, expect, it } from 'vitest';
import { countryOptions } from '../../src/analytics/demographics/filters';

describe('opciones del filtro abierto (infraestructura; DD3 no habilitada)', () => {
  it('respeta el orden, excluye ausentes y vacíos y conserva los valores exactos', () => {
    const rows = ['Chile', ' São Tomé ', 'Argentina', 'sin dato', '', '  ', 'Chile'].map((raw) => ({ raw }));
    expect(countryOptions(rows)).toEqual([{ raw: 'Chile' }, { raw: ' São Tomé ' }, { raw: 'Argentina' }]);
  });
  it('conserva una selección que deja de figurar sin mutar las filas', () => {
    const rows = [{ raw: 'Chile' }];
    expect(countryOptions(rows, 'a&b=c')).toEqual([{ raw: 'Chile' }, { raw: 'a&b=c' }]);
    expect(rows).toEqual([{ raw: 'Chile' }]);
    expect(countryOptions(rows, null)).toEqual(rows);
  });
});
