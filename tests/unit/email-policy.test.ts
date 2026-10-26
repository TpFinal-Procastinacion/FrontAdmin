import { describe, expect, it } from 'vitest';
import { normalize, validate, toRequestValue } from '../../src/profile/email-policy';
describe('política de email compartida de 005', () => {
  it('recorta extremos sin cambiar mayúsculas ni espacios internos', () => {
    expect(normalize('  Ana.Perez@Mail.com ')).toBe('Ana.Perez@Mail.com');
    expect(normalize(' a na@mail.com ')).toBe('a na@mail.com');
    expect(toRequestValue(' ana@estudio.com.ar ')).toBe('ana@estudio.com.ar');
  });
  it.each(['', '   '])('rechaza vacío %j', (value) => expect(validate(normalize(value))).toBe('Ingresá tu email'));
  it.each(['ana', 'ana@', '@mail.com', 'ana@mail', 'ana@@mail.com', 'a na@mail.com', '.ana@x.com', 'ana@.com', 'ana@x..com', 'a\u0000@x.com'])('rechaza formato %j', (value) => {
    expect(validate(value)).toBe('Ingresá un email válido'); expect(() => toRequestValue(value)).toThrow();
  });
  it('limita por puntos de código, sin restringir proveedores', () => {
    expect(validate(`${'é'.repeat(249)}@x.com`)).toBeNull();
    expect(validate(`${'é'.repeat(250)}@x.com`)).toBe('El email no puede superar los 255 caracteres');
  });
});
