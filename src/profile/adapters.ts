import { parseAdminResponse } from '../api/adapters/admins';
import { ApiError } from '../api/errors';
export function adaptProfile(data: unknown, expected?: { adminId: number; username: string }) {
  const profile = parseAdminResponse(data);
  if (expected && (profile.adminId !== expected.adminId || profile.username !== expected.username)) throw new ApiError('invalidResponse');
  return profile;
}
export function adaptUpdatedPassword(data: unknown): string {
  if (!data || typeof data !== 'object' || !('updated' in data) || typeof data.updated !== 'string') throw new ApiError('invalidResponse');
  return data.updated;
}
