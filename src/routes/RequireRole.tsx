import type { Rol } from '../api/adapters/admins';
import { Navigate, Outlet } from 'react-router-dom';
import { useSession } from '../session/useSession';

/** Rol no permitido → `/acceso-denegado` con la sesión intacta (contracts/ui-routes.md). */
export function RequireRole({ roles }: { roles: readonly Rol[] }) {
  const { snapshot } = useSession();
  if (snapshot.status !== 'authenticated') return null; // RequireSession ya resolvió ese caso
  if (!roles.includes(snapshot.rol)) return <Navigate to="/acceso-denegado" replace />;
  return <Outlet />;
}
