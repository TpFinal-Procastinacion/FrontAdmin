import type { ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useSession } from '../session/useSession';
import { sanitizeReturnTo } from './returnTo';

/** Para `/login`: con sesión autenticada redirige a `returnTo` válido o a `/` (FR-023). */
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
  return <>{children}</>;
}
