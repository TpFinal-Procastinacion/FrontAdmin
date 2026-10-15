import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { SessionErrorPage } from '../pages/SessionErrorPage';
import { useSession } from '../session/useSession';
import { sanitizeReturnTo } from './returnTo';

/**
 * Para `/login`: con sesión autenticada redirige a `returnTo` válido o a `/` (FR-023).
 * Si `/me` falló por red/5xx justo después del login, ofrece Reintentar / Cerrar sesión (FR-019b)
 * en lugar de dejar el formulario de login sin explicación.
 */
export function RedirectIfAuthenticated({ children }: { children: ReactNode }) {
  const { snapshot } = useSession();
  const location = useLocation();

  if (snapshot.status === 'authenticated') {
    const target = sanitizeReturnTo(
      (location.state as { returnTo?: unknown } | null)?.returnTo,
      snapshot.rol,
    );
    return <Navigate to={target} replace />;
  }
  if (snapshot.status === 'recoverableError') return <SessionErrorPage />;
  return <>{children}</>;
}
