import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, clearSession, readSession, writeSession, type StoredSession } from '../../src/session/storage';

const valid: StoredSession = {
  v: 1,
  accessToken: 'tok',
  tokenType: 'bearer',
  expiresAt: 1_800_000_000_000,
  timezone: 'America/Argentina/Buenos_Aires',
  profile: { username: 'root', rol: 'SUPERADMIN' },
};

describe('storage de sesión', () => {
  beforeEach(() => sessionStorage.clear());

  it('sin clave → none', () => expect(readSession().kind).toBe('none'));

  it('escribe y lee un esquema válido', () => {
    writeSession(valid);
    expect(readSession()).toEqual({ kind: 'valid', session: valid });
  });

  it('acepta token_type en cualquier capitalización', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...valid, tokenType: 'Bearer' }));
    expect(readSession().kind).toBe('valid');
  });

  it('JSON corrupto → corrupt', () => {
    sessionStorage.setItem(STORAGE_KEY, '{no-json');
    expect(readSession().kind).toBe('corrupt');
  });

  it('versión distinta → corrupt', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...valid, v: 2 }));
    expect(readSession().kind).toBe('corrupt');
  });

  it.each(['accessToken', 'tokenType', 'expiresAt', 'timezone'])('falta %s → corrupt', (field) => {
    const copy: Record<string, unknown> = { ...valid };
    delete copy[field];
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(copy));
    expect(readSession().kind).toBe('corrupt');
  });

  it('tipos incorrectos o perfil con rol desconocido → corrupt', () => {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...valid, expiresAt: '123' }));
    expect(readSession().kind).toBe('corrupt');
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ ...valid, profile: { username: 'x', rol: 'Otro' } }));
    expect(readSession().kind).toBe('corrupt');
  });

  it('nunca persiste contraseña', () => {
    writeSession(valid);
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toMatch(/password|contrase/i);
  });

  it('clearSession borra la clave', () => {
    writeSession(valid);
    clearSession();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
