import { describe, expect, it } from 'vitest';
import { adaptProfile, adaptUpdatedPassword } from '../../src/profile/adapters';
const body = { admin_id: 1, username: 'test', email: null, rol: 'Admin', is_active: true, created_at: 'ignored' };
describe('perfil propio: adaptadores sobre unknown', () => {
  it('acepta email null y no expone campos internos adicionales', () => expect(adaptProfile(body)).toEqual({ adminId: 1, username: 'test', email: null, rol: 'Admin', isActive: true }));
  it.each([{ rol: 'admin' }, { rol: 'SUPERADMIN ' }, { email: 4 }, { admin_id: 1.5 }, { is_active: undefined }])('rechaza %j', (change) => expect(() => adaptProfile({ ...body, ...change })).toThrow());
  it('un guard de cuenta exige identidad exacta', () => {
    expect(() => adaptProfile(body, { adminId: 2, username: 'test' })).toThrow();
    expect(() => adaptProfile(body, { adminId: 1, username: 'other' })).toThrow();
  });
  it('el cambio de contraseña exige updated texto', () => {
    expect(adaptUpdatedPassword({ updated: 'test' })).toBe('test');
    for (const data of [{}, { updated: true }, null]) expect(() => adaptUpdatedPassword(data)).toThrow();
  });
});
