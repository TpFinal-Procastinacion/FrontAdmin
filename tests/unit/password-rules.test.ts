import { describe, expect, it } from 'vitest';
import { validatePassword } from '../../src/profile/password-rules';
describe('contraseñas: reglas y ausencia de transformaciones', () => {
  it('comprueba actual, rango, diferencia y confirmación', () => {
    expect(validatePassword('', '12345678', '12345678').currentPassword).toBeTruthy();
    expect(validatePassword('old', 'short', 'short').newPassword).toBeTruthy();
    expect(validatePassword('12345678', '12345678', '12345678').newPassword).toBeTruthy();
    expect(validatePassword('old', '12345678', 'different').confirm).toBeTruthy();
  });
  it('cuenta puntos de código y no impone límites de creación a la actual', () => {
    expect(validatePassword('x'.repeat(200), '😀'.repeat(128), '😀'.repeat(128))).toEqual({});
    expect(validatePassword('old', '😀'.repeat(129), '😀'.repeat(129)).newPassword).toBeTruthy();
    expect(validatePassword(' ', ' 123456 ', ' 123456 ')).toEqual({});
  });
});
