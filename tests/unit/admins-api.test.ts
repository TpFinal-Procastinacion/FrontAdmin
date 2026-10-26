import { beforeEach, describe, expect, it, vi } from 'vitest';
import { requestProtected, requestProtectedMutation } from '../../src/api/client';
import * as api from '../../src/admins/api';
vi.mock('../../src/api/client', () => ({ requestProtected: vi.fn(), requestProtectedMutation: vi.fn() }));
const raw = { admin_id: 2, username: 'José uno', email: null, rol: 'Admin', is_active: true };
const account = { adminId: 2, username: 'José uno', email: null, rol: 'Admin' as const, isActive: true };
describe('API de gestión usa exclusivamente operaciones protegidas', () => {
  beforeEach(() => { vi.resetAllMocks(); });
  it('lista y detalle usan lecturas y codificación centralizada', async () => {
    const signal = new AbortController().signal; vi.mocked(requestProtected).mockResolvedValueOnce([raw]).mockResolvedValueOnce(raw);
    await api.listAccounts(1, signal); await api.getAccount(account, 1, signal);
    expect(requestProtected).toHaveBeenNthCalledWith(1, '/api/admin/admins', { expectedGeneration: 1, signal });
    expect(requestProtected).toHaveBeenNthCalledWith(2, '/api/admin/admins/Jos%C3%A9%20uno', { expectedGeneration: 1, signal });
  });
  it('POST, PATCH y DELETE conservan cuerpos exactos y excepción 403 local', async () => {
    vi.mocked(requestProtectedMutation).mockResolvedValueOnce(raw).mockResolvedValueOnce(raw).mockResolvedValueOnce({ deleted: account.username });
    const body = { username: account.username, password: crypto.randomUUID() };
    await api.createAccount(body, 1); await api.patchAccount(account, { is_active: false }, 1); await api.deleteAccount(account, 1);
    expect(requestProtectedMutation).toHaveBeenNthCalledWith(1, '/api/admin/admins', { method: 'POST', body, expectedGeneration: 1, forbidden: 'caller' });
    expect(requestProtectedMutation).toHaveBeenNthCalledWith(2, '/api/admin/admins/Jos%C3%A9%20uno', { method: 'PATCH', body: { is_active: false }, expectedGeneration: 1, forbidden: 'caller' });
    expect(requestProtectedMutation).toHaveBeenNthCalledWith(3, '/api/admin/admins/Jos%C3%A9%20uno', { method: 'DELETE', expectedGeneration: 1, forbidden: 'caller' });
  });
  it('bloquea cuentas protegidas y no gestionables aun ante llamadas accidentales', async () => {
    for (const target of [{ ...account, rol: 'SUPERADMIN' as const }, { ...account, username: 'me' }, { ...account, username: 'a/b' }]) {
      await expect(api.patchAccount(target, { is_active: false }, 1)).rejects.toThrow(); await expect(api.deleteAccount(target, 1)).rejects.toThrow();
    }
    expect(requestProtectedMutation).not.toHaveBeenCalled();
  });
});
