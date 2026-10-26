import type { Rol } from '../api/adapters/admins';

/** Rutas registradas con los roles permitidos (contracts/ui-routes.md). Las rutas de 002–004 se agregan en sus features. */
export const ROUTE_ROLES: Readonly<Record<string, readonly Rol[]>> = {
  '/': ['SUPERADMIN', 'Admin'],
  '/perfil': ['SUPERADMIN', 'Admin'],
  '/administradores': ['SUPERADMIN'],
  '/acceso-denegado': ['SUPERADMIN', 'Admin'],
};
