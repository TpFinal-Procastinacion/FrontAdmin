import { useEffect } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { SessionErrorPage } from '../pages/SessionErrorPage';
import { useSession } from '../session/useSession';

export function SessionLoading() {
  return (
    <main aria-busy="true">
      <p role="status">Verificando sesión…</p>
    </main>
  );
}

/** Guard de rutas protegidas (contracts/ui-routes.md). Nunca pinta contenido protegido sin sesión válida. */
export function RequireSession() {
  const { snapshot, notice, expire } = useSession();
  const location = useLocation();

  // Comprobación de vencimiento antes de cada navegación protegida (FR-016, R10).
  const expired = snapshot.status === 'authenticated' && snapshot.expiresAt <= Date.now();
  useEffect(() => {
    if (expired) expire();
  }, [expired, expire, location.key]);

  if (expired) return <SessionLoading />;

  switch (snapshot.status) {
    case 'authenticated':
      return <Outlet />;
    case 'verifyingProfile':
      return <SessionLoading />;
    case 'recoverableError':
      return <SessionErrorPage />;
    default: {
      // Tras un logout explícito no se recuerda la ruta.
      const returnTo = notice === 'loggedOut' || notice === 'passwordChanged' ? undefined : location.pathname + location.search;
      return <Navigate to="/login" replace state={returnTo ? { returnTo } : undefined} />;
    }
  }
}
