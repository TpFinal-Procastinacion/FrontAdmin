import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { SessionContext, type SessionContextValue } from '../../src/session/context';
import { useAccounts } from '../../src/admins/useAccounts';
import * as api from '../../src/admins/api';
import { ApiError } from '../../src/api/errors';
vi.mock('../../src/admins/api', () => ({ listAccounts: vi.fn(), getAccount: vi.fn(), createAccount: vi.fn(), patchAccount: vi.fn(), deleteAccount: vi.fn() }));
const account = { adminId: 2, username: 'ana', email: 'a@example.test', rol: 'Admin' as const, isActive: true };
function context(): SessionContextValue { return { snapshot: { status: 'authenticated', generation: 1, adminId: 1, timezone: 'UTC', rol: 'SUPERADMIN', expiresAt: Date.now() + 60000, sessionAbortSignal: new AbortController().signal }, profile: { ...account, adminId: 1, rol: 'SUPERADMIN' }, notice: null, rejection: null, loginError: null, login: vi.fn(), logout: vi.fn(), retry: vi.fn(), expire: vi.fn(), endSession: vi.fn(), applyProfile: vi.fn(), rejectProfile: vi.fn() }; }
function gate<T>() { let resolve!: (value: T) => void; const promise = new Promise<T>(done => { resolve = done; }); return { resolve, promise }; }
function setup() { const access = context(); const hook = renderHook(() => useAccounts(), { wrapper: ({ children }) => <SessionContext.Provider value={access}>{children}</SessionContext.Provider> }); return { ...hook, access }; }
describe('coordinador de gestión: orden y aislamiento', () => {
  beforeEach(() => { vi.resetAllMocks(); vi.mocked(api.listAccounts).mockResolvedValue([account]); });
  it('bloquea solo la misma cuenta y no reintenta', async () => {
    const pending = gate<typeof account>(); vi.mocked(api.patchAccount).mockReturnValue(pending.promise);
    const { result } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    let first!: Promise<boolean>; act(() => { first = result.current.mutate('edit', account, { is_active: false }); });
    await act(async () => { expect(await result.current.mutate('delete', account)).toBe(false); });
    const other = { ...account, username: 'otra', adminId: 3 };
    let second!: Promise<boolean>; act(() => { second = result.current.mutate('edit', other, { email: 'other@example.test' }); });
    expect(api.patchAccount).toHaveBeenCalledTimes(2);
    await act(async () => { pending.resolve(account); await first; await second; });
  });
  it('20 respuestas de otra identidad no cambian lista, operaciones ni mensajes', async () => {
    const pending = gate<typeof account>(); vi.mocked(api.patchAccount).mockReturnValue(pending.promise);
    const { result, access, rerender } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    const writes: Promise<boolean>[] = [];
    act(() => { for (let index = 0; index < 20; index++) writes.push(result.current.mutate('edit', { ...account, username: `cuenta${index}`, adminId: 10 + index }, { email: 'obsolete@example.test' })); });
    const before = result.current.list;
    access.snapshot = { ...access.snapshot, generation: 2, adminId: 99 } as typeof access.snapshot; rerender();
    await act(async () => { pending.resolve({ ...account, email: 'obsolete@example.test' }); await Promise.all(writes); });
    expect(result.current.list).toBe(before); expect(Object.values(result.current.ops).every(op => op.kind === 'submitting')).toBe(true);
    expect(api.patchAccount).toHaveBeenCalledTimes(20);
  });
  it('salir aborta lecturas pero deja terminar escrituras sin publicar ni reconsultar', async () => {
    const pending = gate<typeof account>(); vi.mocked(api.patchAccount).mockReturnValue(pending.promise);
    const { result, unmount } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    let write!: Promise<boolean>; act(() => { write = result.current.mutate('edit', account, { is_active: false }); });
    const signal = vi.mocked(api.listAccounts).mock.calls[0][1]; unmount(); expect(signal.aborted).toBe(true);
    pending.resolve(account); expect(await write).toBe(false); expect(api.listAccounts).toHaveBeenCalledTimes(1);
  });
  it('una lectura vieja no revierte éxito confirmado', async () => {
    const stale = gate<typeof account[]>(); vi.mocked(api.listAccounts).mockReturnValueOnce(stale.promise).mockResolvedValueOnce([{ ...account, isActive: false }]);
    vi.mocked(api.patchAccount).mockResolvedValue({ ...account, isActive: false });
    const { result } = setup(); await act(async () => { await result.current.mutate('edit', account, { is_active: false }); });
    await act(async () => { stale.resolve([account]); });
    expect(result.current.list.accounts[0].isActive).toBe(false); expect(result.current.ops['account:ana'].kind).toBe('success');
  });
  it('el 404 elimina localmente y reconsulta; el 401 no produce un incierto', async () => {
    vi.mocked(api.deleteAccount).mockRejectedValueOnce(new ApiError('notFound')).mockRejectedValueOnce(new ApiError('unauthorized'));
    const { result } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    await act(async () => { await result.current.mutate('delete', account); });
    expect(result.current.ops['account:ana']).toMatchObject({ kind: 'error', message: 'Esa cuenta ya no existe' });
    await act(async () => { await result.current.mutate('delete', account); });
    expect(result.current.ops['account:ana'].kind).not.toBe('uncertain');
  });
  it.each(['edit', 'delete', 'reset'] as const)('%s incierto conserva solo el intento no secreto', async action => {
    vi.mocked(api.patchAccount).mockRejectedValue(new ApiError('server')); vi.mocked(api.deleteAccount).mockRejectedValue(new ApiError('server'));
    const { result } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    const secret = crypto.randomUUID();
    await act(async () => { await result.current.mutate(action, account, action === 'reset' ? { password: secret } : { is_active: false }); });
    const state = result.current.ops['account:ana']; expect(state.kind).toBe('uncertain'); expect(JSON.stringify(state)).not.toContain(secret);
    if (state.kind === 'uncertain') expect(state.attempt).toEqual(action === 'reset' ? null : { username: 'ana', ...(action === 'edit' ? { is_active: false } : {}) });
  });
  it.each([
    { action: 'edit' as const, absent: false, active: false, expected: 'Los cambios figuran aplicados' },
    { action: 'edit' as const, absent: false, active: true, expected: 'Los cambios no figuran aplicados en este momento' },
    { action: 'delete' as const, absent: true, active: true, expected: 'La cuenta figura eliminada' },
    { action: 'delete' as const, absent: false, active: true, expected: 'La cuenta todavía figura' },
  ])('comprobación manual: $expected', async ({ action, absent, active, expected }) => {
    const { result } = setup(); await waitFor(() => expect(result.current.list.loaded).toBe(true));
    if (absent) vi.mocked(api.getAccount).mockRejectedValue(new ApiError('notFound')); else vi.mocked(api.getAccount).mockResolvedValue({ ...account, isActive: active });
    await act(async () => { await result.current.check('account:ana', { username: 'ana', is_active: false }, action); });
    expect(result.current.verify['account:ana']).toContain(expected); expect(result.current.verify['account:ana']).toContain('podría procesarse después');
    expect(api.patchAccount).not.toHaveBeenCalled(); expect(api.deleteAccount).not.toHaveBeenCalled();
  });
});
