import { isRol, type Rol } from '../api/adapters/admins';

export const STORAGE_KEY = 'frontadmin.session.v1';

export interface StoredSession {
  v: 1;
  accessToken: string;
  tokenType: 'bearer';
  expiresAt: number;
  timezone: string;
  profile?: { username: string; rol: Rol };
}

export type ReadResult =
  | { kind: 'none' }
  | { kind: 'corrupt' }
  | { kind: 'valid'; session: StoredSession };

export function validateStoredSession(data: unknown): StoredSession | null {
  if (!data || typeof data !== 'object') return null;
  const d = data as Record<string, unknown>;
  if (d.v !== 1) return null;
  if (typeof d.accessToken !== 'string' || d.accessToken === '') return null;
  if (typeof d.tokenType !== 'string' || d.tokenType.toLowerCase() !== 'bearer') return null;
  if (typeof d.expiresAt !== 'number' || !Number.isInteger(d.expiresAt) || d.expiresAt <= 0) {
    return null;
  }
  if (typeof d.timezone !== 'string' || d.timezone === '') return null;

  let profile: StoredSession['profile'];
  if (d.profile !== undefined) {
    const p = d.profile as Record<string, unknown> | null;
    if (!p || typeof p !== 'object' || typeof p.username !== 'string' || !isRol(p.rol)) {
      return null;
    }
    profile = { username: p.username, rol: p.rol };
  }

  return {
    v: 1,
    accessToken: d.accessToken,
    tokenType: 'bearer',
    expiresAt: d.expiresAt,
    timezone: d.timezone,
    ...(profile ? { profile } : {}),
  };
}

export function readSession(storage: Storage = sessionStorage): ReadResult {
  let raw: string | null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return { kind: 'none' };
  }
  if (raw === null) return { kind: 'none' };
  try {
    const session = validateStoredSession(JSON.parse(raw));
    return session ? { kind: 'valid', session } : { kind: 'corrupt' };
  } catch {
    return { kind: 'corrupt' };
  }
}

export function writeSession(session: StoredSession, storage: Storage = sessionStorage): void {
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(session));
  } catch {
    // Almacenamiento no disponible: la sesión vive solo en memoria.
  }
}

export function clearSession(storage: Storage = sessionStorage): void {
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Nada que limpiar.
  }
}
