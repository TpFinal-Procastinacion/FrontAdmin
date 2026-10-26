import { useCallback, useEffect, useMemo, useReducer, useRef, type ReactNode } from 'react';
import { getMe, isRol, type AdminProfile } from '../api/adapters/admins';
import type { ProfileGuard } from '../profile/types';
import { login as loginRequest } from '../api/adapters/auth';
import { configureClient } from '../api/client';
import { isApiError, type ApiError } from '../api/errors';
import { SessionContext, type SessionContextValue } from './context';
import {
  initialState,
  sessionReducer,
  type LoginError,
  type SessionEvent,
  type SessionSnapshot,
  type SessionState,
} from './machine';
import { clearSession, readSession, writeSession } from './storage';
import { getBrowserTimezone } from './timezone';

function bootState(): SessionState {
  const stored = readSession();
  if (stored.kind !== 'valid' || stored.session.expiresAt <= Date.now()) clearSession();
  return sessionReducer(initialState(), { type: 'BOOT', stored, now: Date.now() });
}

function loginErrorFrom(error: ApiError): LoginError {
  switch (error.kind) {
    case 'unauthorized':
      return 'invalidCredentials';
    case 'network':
      return 'network';
    case 'server':
      return 'server';
    case 'validation':
      return 'timezone';
    default:
      return 'generic';
  }
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, rawDispatch] = useReducer(sessionReducer, undefined, bootState);

  // Estado vigente para acciones asíncronas (evita cierres sobre estado viejo).
  const stateRef = useRef(state);
  const attachedControllers = useRef(new Set<AbortController>());
  stateRef.current = state;
  const dispatch = useCallback((event: SessionEvent) => {
    // Mantiene stateRef al día entre dispatch y render.
    const previousGeneration = stateRef.current.generation;
    stateRef.current = sessionReducer(stateRef.current, event);
    if (previousGeneration !== stateRef.current.generation) {
      for (const controller of attachedControllers.current) controller.abort();
    }
    rawDispatch(event);
  }, []);

  // Señal de sesión: una por generación; se aborta al cambiar (logout, expiración, 401, nuevo login).
  const sessionController = useMemo(() => new AbortController(), [state.generation]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const attached = attachedControllers.current;
    attached.add(sessionController);
    return () => {
      attached.delete(sessionController);
      // StrictMode reanexa el mismo efecto antes de esta microtarea. Un fin real
      // de generación/desmontaje sí aborta; no reutilizamos una señal abortada.
      queueMicrotask(() => {
        if (!attached.has(sessionController)) sessionController.abort();
      });
    };
  }, [sessionController]);

  /* ---- Acciones ---- */

  const login = useCallback(
    async (username: string, password: string) => {
      const status = stateRef.current.status;
      if (status !== 'anonymous' && status !== 'rejected') return; // bloquea doble envío (SC-004)

      dispatch({ type: 'SUBMIT_LOGIN' });
      const generation = stateRef.current.generation;

      const timezone = getBrowserTimezone();
      if (!timezone) {
        dispatch({ type: 'LOGIN_FAIL', generation, error: 'timezone' });
        return;
      }

      try {
        const result = await loginRequest(username, password, timezone);
        writeSession({
          v: 1,
          accessToken: result.accessToken,
          tokenType: 'bearer',
          expiresAt: result.expiresAt,
          timezone,
        });
        dispatch({
          type: 'LOGIN_OK',
          generation,
          credential: { accessToken: result.accessToken, expiresAt: result.expiresAt, timezone },
        });
      } catch (error) {
        if (isApiError(error) && error.kind === 'aborted') return;
        dispatch({
          type: 'LOGIN_FAIL',
          generation,
          error: isApiError(error) ? loginErrorFrom(error) : 'generic',
        });
      }
    },
    [dispatch],
  );

  const retry = useCallback(() => {
    dispatch({ type: 'RETRY', generation: stateRef.current.generation });
  }, [dispatch]);

  const logout = useCallback(() => {
    clearSession();
    dispatch({ type: 'LOGOUT' });
  }, [dispatch]);

  const expire = useCallback(() => {
    clearSession();
    dispatch({ type: 'EXPIRED', generation: stateRef.current.generation });
  }, [dispatch]);

  const matchesGuard = useCallback((guard: ProfileGuard) => {
    const current = stateRef.current;
    return current.status === 'authenticated' && current.generation === guard.expectedGeneration && current.profile?.adminId === guard.expectedAdminId;
  }, []);

  const rejectProfile = useCallback((reason: 'inactive' | 'profileUnavailable', guard: ProfileGuard) => {
    if (!matchesGuard(guard)) return;
    clearSession();
    dispatch({ type: 'PROFILE_REJECTED', generation: guard.expectedGeneration, reason });
  }, [dispatch, matchesGuard]);

  const applyProfile = useCallback((next: AdminProfile, guard: ProfileGuard): 'applied' | 'discarded' | 'rejected' => {
    if (!matchesGuard(guard) || next.adminId !== guard.expectedAdminId) return 'discarded';
    if (!isRol(next.rol) || !next.isActive) {
      rejectProfile(!isRol(next.rol) ? 'profileUnavailable' : 'inactive', guard);
      return 'rejected';
    }
    dispatch({ type: 'PROFILE_UPDATED', generation: guard.expectedGeneration, expectedAdminId: guard.expectedAdminId, profile: next });
    return 'applied';
  }, [dispatch, matchesGuard, rejectProfile]);

  const endSession = useCallback((reason: 'passwordChanged', guard?: ProfileGuard) => {
    if (guard && !matchesGuard(guard)) return;
    clearSession();
    dispatch({ type: 'LOGOUT', reason });
  }, [dispatch, matchesGuard]);

  /* ---- Verificación de perfil (GET /me) ---- */

  const { status, generation, credential } = state;
  useEffect(() => {
    if (status !== 'verifyingProfile' || !credential) return;
    const controller = new AbortController();

    getMe(credential.accessToken, credential.timezone, controller.signal)
      .then((profile) => {
        if (!profile.isActive) {
          clearSession();
          dispatch({ type: 'PROFILE_REJECTED', generation, reason: 'inactive' });
          return;
        }
        writeSession({
          v: 1,
          accessToken: credential.accessToken,
          tokenType: 'bearer',
          expiresAt: credential.expiresAt,
          timezone: credential.timezone,
          profile: { username: profile.username, rol: profile.rol },
        });
        dispatch({ type: 'PROFILE_OK', generation, profile });
      })
      .catch((error: unknown) => {
        if (!isApiError(error) || error.kind === 'aborted') return;
        switch (error.kind) {
          case 'unauthorized':
            clearSession();
            dispatch({ type: 'PROFILE_UNAUTHORIZED', generation });
            break;
          case 'network':
          case 'server':
            dispatch({ type: 'PROFILE_TRANSIENT', generation });
            break;
          default: // 404, rol desconocido, respuesta inválida, 403…
            clearSession();
            dispatch({ type: 'PROFILE_REJECTED', generation, reason: 'profileUnavailable' });
        }
      });

    return () => controller.abort();
  }, [status, generation, credential, dispatch]);

  /* ---- Expiración: timer a expires_at + re-chequeo al volver a la pestaña (FR-016, R10) ---- */

  const expiresAt = credential?.expiresAt;
  useEffect(() => {
    if (expiresAt === undefined) return;
    const check = () => {
      if (Date.now() >= expiresAt) expire();
    };
    const timer = setTimeout(check, Math.max(0, expiresAt - Date.now()));
    const onVisibility = () => {
      if (document.visibilityState === 'visible') check();
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [expiresAt, generation, expire]);

  /* ---- Cliente HTTP: único manejador de 401 (FR-016) ---- */

  useEffect(() => {
    configureClient({
      getToken: () => stateRef.current.credential?.accessToken ?? null,
      getExpiresAt: () => stateRef.current.credential?.expiresAt ?? null,
      getTimezone: () => stateRef.current.credential?.timezone ?? null,
      getGeneration: () => stateRef.current.generation,
      getSessionSignal: () => sessionController.signal,
      onUnauthorized: (gen) => {
        if (gen !== stateRef.current.generation) return;
        clearSession();
        dispatch({ type: 'EXPIRED', generation: gen });
      },
    });
    return () => configureClient(null);
  }, [sessionController, dispatch]);

  /* ---- Valor del contexto ---- */

  const snapshot = useMemo<SessionSnapshot>(() => {
    if (state.status === 'authenticated' && state.profile && state.credential) {
      return {
        status: 'authenticated',
        generation: state.generation,
        adminId: state.profile.adminId,
        timezone: state.credential.timezone,
        expiresAt: state.credential.expiresAt,
        rol: state.profile.rol,
        sessionAbortSignal: sessionController.signal,
      };
    }
    return {
      status: state.status as Exclude<SessionState['status'], 'authenticated'>,
      generation: state.generation,
    };
  }, [state, sessionController]);

  const value = useMemo<SessionContextValue>(
    () => ({
      snapshot,
      profile: state.profile,
      notice: state.notice,
      loginError: state.loginError,
      rejection: state.rejection,
      login,
      retry,
      logout,
      expire,
      applyProfile,
      endSession,
      rejectProfile,
    }),
    [snapshot, state.profile, state.notice, state.loginError, state.rejection, login, retry, logout, expire, applyProfile, endSession, rejectProfile],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}
