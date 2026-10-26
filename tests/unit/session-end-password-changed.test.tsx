import { describe, expect, it } from 'vitest';
import { initialState, sessionReducer } from '../../src/session/machine';
describe('SP-6: aviso y limpieza de cierre local', () => {
  it('passwordChanged limpia la credencial y el perfil e incrementa generación; logout conserva loggedOut', () => {
    const state = { ...initialState(), generation: 3, credential: { accessToken: 'simulated', expiresAt: 9999999999999, timezone: 'UTC' } };
    expect(sessionReducer(state, { type: 'LOGOUT', reason: 'passwordChanged' })).toMatchObject({ notice: 'passwordChanged', generation: 4, credential: null, profile: null });
    expect(sessionReducer(state, { type: 'LOGOUT' }).notice).toBe('loggedOut');
  });
});
