import { act, renderHook, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { SessionContext, type SessionContextValue } from '../../src/session/context';
import { ApiError } from '../../src/api/errors';
import { fetchProfile } from '../../src/profile/api';
import { useProfileLoad, type ProfileCoordinator } from '../../src/profile/useProfileLoad';
vi.mock('../../src/profile/api', () => ({ fetchProfile: vi.fn() }));
const profile = { adminId: 1, username: 'test', email: 'test@x.com', rol: 'Admin' as const, isActive: true };
function context(): SessionContextValue {
  return { snapshot: { status: 'authenticated', generation: 1, adminId: 1, timezone: 'UTC', rol: 'Admin', expiresAt: Date.now() + 60000, sessionAbortSignal: new AbortController().signal }, profile, notice: null, rejection: null, loginError: null, login: vi.fn(), logout: vi.fn(), retry: vi.fn(), expire: vi.fn(), endSession: vi.fn(), applyProfile: vi.fn(() => 'applied' as const), rejectProfile: vi.fn() };
}
describe('carga de perfil: requestId, época y scope', () => {
  it('una lectura nueva aborta la anterior y solo publica la última', async () => {
    const requests: { signal: AbortSignal; resolve: (data: typeof profile) => void }[] = [];
    vi.mocked(fetchProfile).mockImplementation((_generation, signal) => new Promise((resolve) => requests.push({ signal, resolve })));
    const access = context(); const coordinator = { current: { epoch: 0, emailBusy: false } as ProfileCoordinator };
    const { result } = renderHook(() => useProfileLoad(coordinator), { wrapper: ({ children }) => <SessionContext.Provider value={access}>{children}</SessionContext.Provider> });
    let second!: Promise<unknown>; act(() => { second = result.current.reload(); });
    expect(requests[0].signal.aborted).toBe(true);
    await act(async () => { requests[1].resolve(profile); await second; });
    await act(async () => { requests[0].resolve({ ...profile, email: 'old@x.com' }); });
    expect(access.applyProfile).toHaveBeenCalledTimes(1); expect(result.current.state.kind).toBe('ready');
  });
  it('una época distinta descarta la lectura; durante PATCH no inicia otra', async () => {
    let resolve!: (data: typeof profile) => void;
    vi.mocked(fetchProfile).mockImplementation(() => new Promise((done) => { resolve = done; }));
    const access = context(); const coordinator = { current: { epoch: 0, emailBusy: false } as ProfileCoordinator };
    const { result } = renderHook(() => useProfileLoad(coordinator), { wrapper: ({ children }) => <SessionContext.Provider value={access}>{children}</SessionContext.Provider> });
    coordinator.current.epoch++; coordinator.current.emailBusy = true;
    await act(async () => { resolve(profile); await result.current.reload(); });
    expect(access.applyProfile).not.toHaveBeenCalled(); expect(fetchProfile).toHaveBeenCalledTimes(1);
  });
  it('un error inicial bloquea y un error de refresco mantiene el perfil confirmado', async () => {
    vi.mocked(fetchProfile).mockRejectedValueOnce(new ApiError('network')).mockResolvedValueOnce(profile).mockRejectedValueOnce(new ApiError('server'));
    const access = context(); const coordinator = { current: { epoch: 0, emailBusy: false } as ProfileCoordinator };
    const { result } = renderHook(() => useProfileLoad(coordinator), { wrapper: ({ children }) => <SessionContext.Provider value={access}>{children}</SessionContext.Provider> });
    await waitFor(() => expect(result.current.state).toMatchObject({ kind: 'error', initial: true }));
    await act(async () => { await result.current.reload(true); });
    await act(async () => { await result.current.reload(); });
    expect(result.current.state).toMatchObject({ kind: 'error', initial: false, error: 'server' });
    expect(access.applyProfile).toHaveBeenCalledTimes(1);
  });
});
