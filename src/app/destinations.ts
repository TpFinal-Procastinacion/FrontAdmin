import type { Rol } from '../api/adapters/admins';

export interface Destination {
  id: 'inicio' | 'perfil' | 'administradores';
  label: string;
  path: string;
  roles: readonly Rol[];
  /** `false` → se muestra "Próximamente" y no es activable (FR-028). */
  available: boolean;
}

export const DESTINATIONS: readonly Destination[] = [
  { id: 'inicio', label: 'Inicio', path: '/', roles: ['SUPERADMIN', 'Admin'], available: true },
  { id: 'perfil', label: 'Mi perfil', path: '/perfil', roles: ['SUPERADMIN', 'Admin'], available: false },
  {
    id: 'administradores',
    label: 'Gestión de administradores',
    path: '/administradores',
    roles: ['SUPERADMIN'],
    available: false,
  },
];

export function destinationsFor(rol: Rol): Destination[] {
  return DESTINATIONS.filter((d) => d.roles.includes(rol));
}
