import type { Rol } from '../api/adapters/admins';
import { ROUTE_ROLES } from './routeRoles';

function hasControlChars(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) return true;
  }
  return false;
}

/**
 * Retorno post-login seguro (R7, FR-021): solo rutas internas registradas y permitidas por rol.
 * Cualquier otro valor → `/`.
 */
export function sanitizeReturnTo(value: unknown, rol: Rol): string {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//')) return '/';
  if (value.includes('\\') || hasControlChars(value)) return '/';

  const path = value.split(/[?#]/)[0];
  const allowed = ROUTE_ROLES[path];
  if (!allowed || !allowed.includes(rol)) return '/';
  return value;
}
