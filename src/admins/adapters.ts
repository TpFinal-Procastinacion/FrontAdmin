import { parseAdminResponse } from '../api/adapters/admins';
import { ApiError } from '../api/errors';
import type { AdminAccount } from './types';
export function parseAccounts(data: unknown): AdminAccount[] {
  if (!Array.isArray(data)) throw new ApiError('invalidResponse');
  const accounts = data.map(parseAdminResponse);
  if (new Set(accounts.map(a => a.username)).size !== accounts.length) throw new ApiError('invalidResponse');
  return accounts;
}
export function parseTarget(data: unknown, target: Pick<AdminAccount, 'username'> & Partial<Pick<AdminAccount, 'adminId'>>, created = false) {
  const account = parseAdminResponse(data);
  if (account.username !== target.username || (target.adminId !== undefined && account.adminId !== target.adminId) || (created && account.rol !== 'Admin')) throw new ApiError('invalidResponse');
  return account;
}
export function parseDeleted(data: unknown, username: string) {
  if (!data || typeof data !== 'object' || !('deleted' in data) || data.deleted !== username) throw new ApiError('invalidResponse');
}
