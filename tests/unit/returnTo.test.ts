import { describe, expect, it } from 'vitest';
import { sanitizeReturnTo } from '../../src/routes/returnTo';

describe('sanitizeReturnTo (R7, FR-021)', () => {
  it('acepta rutas registradas permitidas por rol', () => {
    expect(sanitizeReturnTo('/administradores', 'SUPERADMIN')).toBe('/administradores');
    expect(sanitizeReturnTo('/', 'Admin')).toBe('/');
    expect(sanitizeReturnTo('/acceso-denegado', 'Admin')).toBe('/acceso-denegado');
  });

  it('conserva query y hash de una ruta válida', () => {
    expect(sanitizeReturnTo('/administradores?x=1#a', 'SUPERADMIN')).toBe('/administradores?x=1#a');
  });

  it('rol no permitido → /', () => {
    expect(sanitizeReturnTo('/administradores', 'Admin')).toBe('/');
  });

  it('ruta no registrada → /', () => {
    expect(sanitizeReturnTo('/no-existe', 'SUPERADMIN')).toBe('/');
    expect(sanitizeReturnTo('/login', 'SUPERADMIN')).toBe('/');
  });

  it.each([
    '//evil.com',
    'https://evil.com',
    'javascript:alert(1)',
    '/\\evil.com',
    '/administradores\\..',
    '/\nadministradores',
    'administradores',
    '',
  ])('valor peligroso %j → /', (value) => {
    expect(sanitizeReturnTo(value, 'SUPERADMIN')).toBe('/');
  });

  it('valores no string → /', () => {
    expect(sanitizeReturnTo(undefined, 'SUPERADMIN')).toBe('/');
    expect(sanitizeReturnTo(null, 'SUPERADMIN')).toBe('/');
    expect(sanitizeReturnTo(42, 'SUPERADMIN')).toBe('/');
  });
});
