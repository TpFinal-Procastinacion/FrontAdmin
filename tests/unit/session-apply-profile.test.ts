import { describe, expect, it } from 'vitest';
import { initialState, sessionReducer, type SessionState } from '../../src/session/machine';
const profile = { adminId: 1, username: 'test', email: 'old@x.com', rol: 'Admin' as const, isActive: true };
const authenticated = (): SessionState => ({ ...initialState(), status: 'authenticated', generation: 2, profile, credential: { accessToken: 'simulated', timezone: 'UTC', expiresAt: Date.now() + 60000 } });
describe('SP-2: actualización del perfil compartido', () => {
  it('aplica solo al administrador y generación vigentes sin incrementarla', () => {
    const state = authenticated();
    const next = sessionReducer(state, { type: 'PROFILE_UPDATED', generation: 2, expectedAdminId: 1, profile: { ...profile, email: 'new@x.com' } });
    expect(next.profile?.email).toBe('new@x.com'); expect(next.generation).toBe(2);
    expect(sessionReducer(state, { type: 'PROFILE_UPDATED', generation: 1, expectedAdminId: 1, profile })).toBe(state);
    expect(sessionReducer(state, { type: 'PROFILE_UPDATED', generation: 2, expectedAdminId: 2, profile })).toBe(state);
  });
  it('rechaza una cuenta inactiva y limpia los datos', () => {
    const next = sessionReducer(authenticated(), { type: 'PROFILE_UPDATED', generation: 2, expectedAdminId: 1, profile: { ...profile, isActive: false } });
    expect(next).toMatchObject({ status: 'rejected', profile: null, credential: null, rejection: 'inactive', generation: 3 });
  });
});
