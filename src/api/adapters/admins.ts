import { requestJson } from '../client';
import { ApiError } from '../errors';

export type Rol = 'SUPERADMIN' | 'Admin';

export interface AdminProfile {
  adminId: number;
  username: string;
  email: string | null;
  rol: Rol;
  isActive: boolean;
}

export function isRol(value: unknown): value is Rol {
  return value === 'SUPERADMIN' || value === 'Admin';
}

export function parseAdminResponse(data: unknown): AdminProfile {
  if (!data || typeof data !== 'object') throw new ApiError('invalidResponse');
  const d = data as Record<string, unknown>;
  if (
    typeof d.admin_id !== 'number' ||
    !Number.isInteger(d.admin_id) ||
    typeof d.username !== 'string' ||
    d.username === '' ||
    (d.email !== null && typeof d.email !== 'string') ||
    typeof d.is_active !== 'boolean' ||
    !isRol(d.rol)
  ) {
    throw new ApiError('invalidResponse');
  }
  return {
    adminId: d.admin_id,
    username: d.username,
    email: d.email,
    rol: d.rol,
    isActive: d.is_active,
  };
}

export async function getMe(
  token: string,
  timezone: string,
  signal?: AbortSignal,
): Promise<AdminProfile> {
  const data = await requestJson('/api/admin/admins/me', { token, timezone, signal });
  return parseAdminResponse(data);
}
