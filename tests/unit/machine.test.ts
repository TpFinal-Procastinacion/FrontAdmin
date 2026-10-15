import { describe, expect, it } from 'vitest';
import type { AdminProfile } from '../../src/api/adapters/admins';
import { initialState, sessionReducer, type SessionState } from '../../src/session/machine';

const cred = { accessToken: 't', expiresAt: 2_000_000, timezone: 'America/Argentina/Buenos_Aires' };
const profile: AdminProfile = { adminId: 1, username: 'root', email: 'r@x.com', rol: 'SUPERADMIN', isActive: true };

function verifying(): SessionState {
  let s = sessionReducer(initialState(), { type: 'SUBMIT_LOGIN' });
  s = sessionReducer(s, { type: 'LOGIN_OK', generation: s.generation, credential: cred });
  return s;
}

describe('BOOT', () => {
  it('sin datos → anonymous', () => {
    const s = sessionReducer(initialState(), { type: 'BOOT', stored: { kind: 'none' }, now: 1 });
    expect(s.status).toBe('anonymous');
    expect(s.notice).toBeNull();
  });
  it('corrupto → anonymous', () => {
    expect(sessionReducer(initialState(), { type: 'BOOT', stored: { kind: 'corrupt' }, now: 1 }).status).toBe(
      'anonymous',
    );
  });
  it('vencido → anonymous con aviso de expiración', () => {
    const s = sessionReducer(initialState(), {
      type: 'BOOT',
      stored: { kind: 'valid', session: { v: 1, accessToken: 't', tokenType: 'bearer', expiresAt: 5, timezone: 'UTC' } },
      now: 10,
    });
    expect(s.status).toBe('anonymous');
    expect(s.notice).toBe('expired');
  });
  it('válido → verifyingProfile', () => {
    const s = sessionReducer(initialState(), {
      type: 'BOOT',
      stored: { kind: 'valid', session: { v: 1, accessToken: 't', tokenType: 'bearer', expiresAt: 50, timezone: 'UTC' } },
      now: 10,
    });
    expect(s.status).toBe('verifyingProfile');
    expect(s.credential?.accessToken).toBe('t');
  });
});

describe('login', () => {
  it('SUBMIT_LOGIN → authenticating y generation++', () => {
    const s = sessionReducer(initialState(), { type: 'SUBMIT_LOGIN' });
    expect(s.status).toBe('authenticating');
    expect(s.generation).toBe(1);
  });
  it('ignora un segundo SUBMIT_LOGIN', () => {
    const s = sessionReducer(initialState(), { type: 'SUBMIT_LOGIN' });
    expect(sessionReducer(s, { type: 'SUBMIT_LOGIN' })).toBe(s);
  });
  it('LOGIN_OK → verifyingProfile', () => expect(verifying().status).toBe('verifyingProfile'));
  it('LOGIN_FAIL → anonymous con error', () => {
    const s = sessionReducer(initialState(), { type: 'SUBMIT_LOGIN' });
    const f = sessionReducer(s, { type: 'LOGIN_FAIL', generation: s.generation, error: 'invalidCredentials' });
    expect(f.status).toBe('anonymous');
    expect(f.loginError).toBe('invalidCredentials');
  });
});

describe('verificación de perfil', () => {
  it('PROFILE_OK → authenticated', () => {
    const v = verifying();
    const s = sessionReducer(v, { type: 'PROFILE_OK', generation: v.generation, profile });
    expect(s.status).toBe('authenticated');
    expect(s.profile).toEqual(profile);
  });
  it('PROFILE_REJECTED → rejected, limpia credencial', () => {
    const v = verifying();
    const s = sessionReducer(v, { type: 'PROFILE_REJECTED', generation: v.generation, reason: 'inactive' });
    expect(s.status).toBe('rejected');
    expect(s.credential).toBeNull();
    expect(s.rejection).toBe('inactive');
  });
  it('PROFILE_UNAUTHORIZED → anonymous con aviso', () => {
    const v = verifying();
    const s = sessionReducer(v, { type: 'PROFILE_UNAUTHORIZED', generation: v.generation });
    expect(s.status).toBe('anonymous');
    expect(s.notice).toBe('expired');
  });
  it('PROFILE_TRANSIENT conserva credencial y RETRY vuelve a verificar', () => {
    const v = verifying();
    const e = sessionReducer(v, { type: 'PROFILE_TRANSIENT', generation: v.generation });
    expect(e.status).toBe('recoverableError');
    expect(e.credential).not.toBeNull();
    expect(sessionReducer(e, { type: 'RETRY', generation: e.generation }).status).toBe('verifyingProfile');
  });
});

describe('cierre y descarte por generación (FR-019c)', () => {
  it('EXPIRED desde authenticated → anonymous, generation++', () => {
    const v = verifying();
    const a = sessionReducer(v, { type: 'PROFILE_OK', generation: v.generation, profile });
    const s = sessionReducer(a, { type: 'EXPIRED', generation: a.generation });
    expect(s.status).toBe('anonymous');
    expect(s.generation).toBe(a.generation + 1);
    expect(s.notice).toBe('expired');
  });
  it('LOGOUT desde cualquier estado → anonymous, generation++', () => {
    const v = verifying();
    const s = sessionReducer(v, { type: 'LOGOUT' });
    expect(s.status).toBe('anonymous');
    expect(s.generation).toBe(v.generation + 1);
    expect(s.notice).toBe('loggedOut');
  });
  it('ignora eventos de generación vieja', () => {
    const v = verifying();
    const out = sessionReducer(v, { type: 'LOGOUT' });
    expect(sessionReducer(out, { type: 'PROFILE_OK', generation: v.generation, profile })).toBe(out);
    expect(sessionReducer(out, { type: 'EXPIRED', generation: v.generation })).toBe(out);
  });
});
