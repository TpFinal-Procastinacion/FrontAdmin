import { isRol, type AdminProfile, type Rol } from '../api/adapters/admins';
import type { ReadResult } from './storage';

export type SessionStatus =
  | 'anonymous'
  | 'authenticating'
  | 'verifyingProfile'
  | 'authenticated'
  | 'recoverableError'
  | 'rejected';

export interface Credential {
  accessToken: string;
  expiresAt: number;
  timezone: string;
}

export type Notice = 'expired' | 'loggedOut' | 'passwordChanged';
export type LoginError = 'invalidCredentials' | 'network' | 'server' | 'timezone' | 'generic';
export type RejectionReason = 'profileUnavailable' | 'inactive';

export interface SessionState {
  status: SessionStatus;
  generation: number;
  credential: Credential | null;
  profile: AdminProfile | null;
  /** Perfil mínimo restaurado del storage; solo para pintar mientras se verifica. */
  hint: { username: string; rol: Rol } | null;
  notice: Notice | null;
  loginError: LoginError | null;
  rejection: RejectionReason | null;
}

/** Interfaz pública consumida por 002–004 (data-model §6). Sin token ni perfil completo. */
export type AuthenticatedSessionSnapshot = {
  status: 'authenticated';
  generation: number;
  adminId: number;
  timezone: string;
  expiresAt: number;
  rol: Rol;
  sessionAbortSignal: AbortSignal;
};

export type SessionSnapshot =
  | AuthenticatedSessionSnapshot
  | {
      status: 'anonymous' | 'authenticating' | 'verifyingProfile' | 'recoverableError' | 'rejected';
      generation: number;
    };

export type SessionEvent =
  | { type: 'BOOT'; stored: ReadResult; now: number }
  | { type: 'SUBMIT_LOGIN' }
  | { type: 'LOGIN_OK'; generation: number; credential: Credential }
  | { type: 'LOGIN_FAIL'; generation: number; error: LoginError }
  | { type: 'PROFILE_OK'; generation: number; profile: AdminProfile }
  | { type: 'PROFILE_UPDATED'; generation: number; expectedAdminId: number; profile: AdminProfile }
  | { type: 'PROFILE_REJECTED'; generation: number; reason: RejectionReason }
  | { type: 'PROFILE_UNAUTHORIZED'; generation: number }
  | { type: 'PROFILE_TRANSIENT'; generation: number }
  | { type: 'RETRY'; generation: number }
  | { type: 'EXPIRED'; generation: number }
  | { type: 'LOGOUT'; reason?: 'passwordChanged' };

const CLEAN = {
  credential: null,
  profile: null,
  hint: null,
  loginError: null,
  rejection: null,
} as const;

export function initialState(): SessionState {
  return { status: 'anonymous', generation: 0, notice: null, ...CLEAN };
}

export function sessionReducer(state: SessionState, event: SessionEvent): SessionState {
  // Eventos de otra generación se ignoran (FR-019c). BOOT, SUBMIT_LOGIN y LOGOUT no la llevan.
  if ('generation' in event && event.generation !== state.generation) return state;

  switch (event.type) {
    case 'BOOT': {
      if (event.stored.kind === 'valid') {
        const s = event.stored.session;
        if (s.expiresAt <= event.now) {
          return { ...state, status: 'anonymous', notice: 'expired', ...CLEAN };
        }
        return {
          ...state,
          status: 'verifyingProfile',
          notice: null,
          ...CLEAN,
          credential: { accessToken: s.accessToken, expiresAt: s.expiresAt, timezone: s.timezone },
          hint: s.profile ?? null,
        };
      }
      return { ...state, status: 'anonymous', notice: null, ...CLEAN };
    }

    case 'SUBMIT_LOGIN':
      if (state.status !== 'anonymous' && state.status !== 'rejected') return state;
      return {
        ...state,
        status: 'authenticating',
        generation: state.generation + 1,
        notice: null,
        ...CLEAN,
      };

    case 'LOGIN_OK':
      if (state.status !== 'authenticating') return state;
      return { ...state, status: 'verifyingProfile', ...CLEAN, credential: event.credential };

    case 'LOGIN_FAIL':
      if (state.status !== 'authenticating') return state;
      return { ...state, status: 'anonymous', ...CLEAN, loginError: event.error };

    case 'PROFILE_OK':
      if (state.status !== 'verifyingProfile') return state;
      return { ...state, status: 'authenticated', profile: event.profile, hint: null };

    case 'PROFILE_REJECTED':
      if (state.status !== 'verifyingProfile' && state.status !== 'authenticated') return state;
      return {
        ...state,
        status: 'rejected',
        generation: state.generation + 1,
        ...CLEAN,
        rejection: event.reason,
      };

    case 'PROFILE_UPDATED':
      if (state.status !== 'authenticated' || state.profile?.adminId !== event.expectedAdminId || event.profile.adminId !== event.expectedAdminId) return state;
      if (!isRol(event.profile.rol) || !event.profile.isActive) {
        return { ...state, status: 'rejected', generation: state.generation + 1, ...CLEAN, rejection: !isRol(event.profile.rol) ? 'profileUnavailable' : 'inactive' };
      }
      return { ...state, profile: event.profile };

    case 'PROFILE_UNAUTHORIZED':
      if (state.status !== 'verifyingProfile') return state;
      return {
        ...state,
        status: 'anonymous',
        generation: state.generation + 1,
        notice: 'expired',
        ...CLEAN,
      };

    case 'PROFILE_TRANSIENT':
      if (state.status !== 'verifyingProfile') return state;
      return { ...state, status: 'recoverableError' };

    case 'RETRY':
      if (state.status !== 'recoverableError') return state;
      return { ...state, status: 'verifyingProfile' };

    case 'EXPIRED':
      if (state.credential === null) return state;
      return {
        ...state,
        status: 'anonymous',
        generation: state.generation + 1,
        notice: 'expired',
        ...CLEAN,
      };

    case 'LOGOUT':
      return {
        ...state,
        status: 'anonymous',
        generation: state.generation + 1,
        notice: event.reason ?? 'loggedOut',
        ...CLEAN,
      };
  }
}
