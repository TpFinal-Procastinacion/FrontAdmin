import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureClient, requestProtectedMutation } from '../../src/api/client';
import { apiErrorFromResponse } from '../../src/api/errors';
import { parseAccounts, parseTarget, parseDeleted } from '../../src/admins/adapters';
import { initialList, listReducer } from '../../src/admins/state';
import { validateNewPassword, confirmationMatches, validatePassword } from '../../src/profile/password-rules';
const raw = { admin_id: 2, username: 'ana', email: null, rol: 'Admin', is_active: true, password_hash: 'discard', created_by: 1 };
describe('fundamento 006', () => {
  afterEach(() => { configureClient(null); vi.unstubAllGlobals(); });
  it.each(['POST', 'PATCH', 'DELETE'] as const)('%s usa cliente único sin repetir errores', async method => {
    const unauthorized = vi.fn();
    configureClient({ getToken: () => 'simulated', getGeneration: () => 1, getExpiresAt: () => Date.now() + 60000, getTimezone: () => 'UTC', getSessionSignal: () => new AbortController().signal, onUnauthorized: unauthorized });
    const fetcher = vi.fn().mockResolvedValue(new Response('{}', { status: 500 })); vi.stubGlobal('fetch', fetcher);
    await expect(requestProtectedMutation('/api/admin/admins/ana', { method, ...(method === 'DELETE' ? {} : { body: { email: 'a@example.test' } }), expectedGeneration: 1, forbidden: 'caller' })).rejects.toMatchObject({ kind: 'server' });
    expect(fetcher).toHaveBeenCalledTimes(1); const options = fetcher.mock.calls[0][1];
    expect(options.headers.Authorization).toBe('Bearer simulated'); expect(options.headers['X-Client-Timezone']).toBe('UTC');
    expect(options.headers['Content-Type']).toBe(method === 'DELETE' ? undefined : 'application/json'); expect(unauthorized).not.toHaveBeenCalled();
  });
  it('descarta secretos y textos de errores de validación', () => {
    const secret = crypto.randomUUID(); const error = apiErrorFromResponse(422, { detail: [{ loc: ['body', 'password'], type: 'string_too_short', input: secret, msg: secret, ctx: { secret } }] });
    expect(JSON.stringify(error) + String(error)).not.toContain(secret); expect(error.fieldErrors).toEqual([{ field: 'password', code: 'string_too_short' }]);
    expect(apiErrorFromResponse(422, { detail: 'no reproducir' }).textDetail).toBe(true);
  });
  it('valida identidad, lista completa y eliminación', () => {
    const [account] = parseAccounts([raw]); expect(account).not.toHaveProperty('password_hash'); expect(account).not.toHaveProperty('created_by');
    expect(() => parseAccounts([raw, raw])).toThrow(); expect(() => parseAccounts([raw, { ...raw, rol: 'Otro' }])).toThrow();
    expect(() => parseTarget(raw, { username: 'otra' }, true)).toThrow(); expect(() => parseTarget(raw, { username: 'ana', adminId: 3 })).toThrow();
    expect(() => parseTarget({ ...raw, rol: 'SUPERADMIN' }, { username: 'ana' }, true)).toThrow(); expect(() => parseDeleted({ deleted: 'otra' }, 'ana')).toThrow();
    expect(() => parseDeleted({ deleted: 'ana' }, 'ana')).not.toThrow();
  });
  it('una lista anterior no pisa una mutación y el fallo posterior conserva datos', () => {
    const account = parseTarget(raw, { username: 'ana' });
    let state = listReducer(initialList, { type: 'start', requestId: 1 }); state = listReducer(state, { type: 'upsert', account });
    expect(listReducer(state, { type: 'loaded', requestId: 1, epoch: 0, accounts: [] })).toBe(state);
    state = listReducer(state, { type: 'start', requestId: 2 }); state = listReducer(state, { type: 'loaded', requestId: 2, epoch: 1, accounts: [account] });
    state = listReducer(state, { type: 'start', requestId: 3 }); state = listReducer(state, { type: 'failed', requestId: 3, epoch: 1, forbidden: false, message: 'error' });
    expect(state.staleNotice).toBe(true); expect(state.accounts).toEqual([account]);
    expect(listReducer(state, { type: 'failed', requestId: 3, epoch: 1, forbidden: true, message: 'sin permiso' }).accounts).toEqual([]);
  });
  it('comparte reglas de contraseña sin imponer contraseña actual a gestión', () => {
    expect(validateNewPassword('😀'.repeat(8))).toBeNull(); expect(validateNewPassword('x'.repeat(129))).toBeTruthy();
    expect(confirmationMatches(' 123456 ', ' 123456 ')).toBe(true); expect(validatePassword('', '12345678', '12345678').currentPassword).toBeTruthy();
  });
});
