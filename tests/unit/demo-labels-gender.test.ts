import { describe, expect, it } from 'vitest';
import { labelForGender, sortGender } from '../../src/analytics/demographics/labels';

describe('labelForGender', () => {
  it('Hombre/Mujer/No binario quedan iguales', () => {
    expect(labelForGender('Hombre')).toBe('Hombre');
    expect(labelForGender('Mujer')).toBe('Mujer');
    expect(labelForGender('No binario')).toBe('No binario');
  });
  it('"sin dato" se traduce a "No informado u otra respuesta"', () => {
    expect(labelForGender('sin dato')).toBe('No informado u otra respuesta');
  });
  it('otra etiqueta desconocida se muestra tal como llega', () => {
    expect(labelForGender('Prefiero no decir')).toBe('Prefiero no decir');
  });
});

describe('sortGender', () => {
  it('ordena las tres categorías conocidas primero, el resto por nombre y "sin dato" al final', () => {
    const rows = [
      { raw: 'sin dato', sourceIndex: 0 },
      { raw: 'Mujer', sourceIndex: 1 },
      { raw: 'Otra', sourceIndex: 2 },
      { raw: 'Hombre', sourceIndex: 3 },
      { raw: 'No binario', sourceIndex: 4 },
    ];
    const sorted = sortGender(rows);
    expect(sorted.map((r) => r.raw)).toEqual(['Hombre', 'Mujer', 'No binario', 'Otra', 'sin dato']);
  });
  it('categoría que no llega no agrega fila en cero', () => {
    const rows = [{ raw: 'Hombre', sourceIndex: 0 }];
    expect(sortGender(rows)).toHaveLength(1);
  });
});
