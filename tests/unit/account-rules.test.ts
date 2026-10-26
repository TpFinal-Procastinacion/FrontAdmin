import { describe, expect, it } from 'vitest';
import { accountAccess, accountPath, validateUsername, buildCreateBody, buildPatch, buildReset } from '../../src/admins/account-rules';
const account = { adminId: 2, username: 'José uno\\dos', email: 'a@example.com', rol: 'Admin' as const, isActive: true };
describe('gestión de cuentas: límites y cuerpos', () => {
  it('protege cuentas y rutas reservadas sin transformar nombres', () => {
    expect(accountAccess({ ...account, rol: 'SUPERADMIN' })).toBe('protected');
    for (const username of ['a/b', 'a?b', 'a#b', 'a%b', 'me']) expect(accountAccess({ ...account, username })).toBe('unmanageable');
    expect(accountPath(account)).toBe('/api/admin/admins/Jos%C3%A9%20uno%5Cdos');
    expect(() => accountPath({ ...account, username: 'me' })).toThrow();
    for (const value of ['ab', 'x'.repeat(101), ' ME ', 'a/b']) expect(validateUsername(value)).toBeTruthy();
    expect(validateUsername('😀😀😀')).toBeNull();
  });
  it('envía solamente cambios permitidos y conserva false', () => {
    expect(buildCreateBody({ username: ' ana ', email: ' ', password: ' 12345678 ', confirm: ' 12345678 ' })).toEqual({ username: ' ana ', password: ' 12345678 ' });
    expect(buildPatch(account, { email: null, isActive: false })).toEqual({ is_active: false });
    expect(() => buildPatch(account, { email: '', isActive: null })).toThrow();
    expect(buildPatch({ ...account, email: null }, { email: '', isActive: null })).toEqual({});
    expect(buildReset(' 12345678 ', ' 12345678 ')).toEqual({ password: ' 12345678 ' });
  });
});
