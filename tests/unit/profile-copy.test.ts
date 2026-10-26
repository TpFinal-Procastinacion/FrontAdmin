import { describe, expect, it } from 'vitest';
import { profileCopy } from '../../src/profile/copy';
describe('textos fijos de perfil', () => {
  it('evita detalles internos, textos del servidor y promesas de revocación', () => {
    const texts = Object.values(profileCopy).join('\n');
    expect(texts).not.toMatch(/APIAdmin|bcrypt|endpoint|Postgres|\bhash\b|\bdetail\b|\bmsg\b|\binput\b|\b[45]\d\d\b|revoc|otras sesiones|otros dispositivos/i);
    expect(texts).not.toMatch(/eliminar cuenta|editar rol|crear cuenta|abandonar.*cambios/i);
  });
});
