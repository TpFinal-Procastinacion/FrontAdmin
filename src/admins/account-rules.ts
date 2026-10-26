import { normalize, validate, toRequestValue } from '../profile/email-policy';
import { validateNewPassword, confirmationMatches } from '../profile/password-rules';
import type { AdminAccount, AccountAccess, CreateDraft, CreateBody, EditDraft, PatchEditBody } from './types';
export function accountAccess(account: AdminAccount): AccountAccess {
  if (account.rol === 'SUPERADMIN') return 'protected';
  return /[/?#%]/u.test(account.username) || account.username === 'me' ? 'unmanageable' : 'manageable';
}
export function validateUsername(value: string): string | null {
  if ([...value].length < 3 || [...value].length > 100) return 'Usá entre 3 y 100 caracteres';
  if (/[/?#%]/u.test(value)) return 'No se permiten / ? # % en el usuario';
  return value.trim().toLowerCase() === 'me' ? 'Ese usuario está reservado' : null;
}
export function accountPath(account: AdminAccount): string {
  if (accountAccess(account) !== 'manageable') throw new Error('Cuenta no gestionable');
  return `/api/admin/admins/${encodeURIComponent(account.username)}`;
}
export function buildCreateBody(draft: CreateDraft): CreateBody {
  if (validateUsername(draft.username) || validateNewPassword(draft.password) || !confirmationMatches(draft.password, draft.confirm)) throw new Error('Revisá los campos');
  return { username: draft.username, password: draft.password, ...(normalize(draft.email) ? { email: toRequestValue(draft.email) } : {}) };
}
export function buildPatch(account: AdminAccount, draft: EditDraft): PatchEditBody {
  const body: PatchEditBody = {};
  if (draft.email !== null) {
    const email = normalize(draft.email);
    if (!email && account.email) throw new Error('No se puede borrar el email guardado');
    if (email && email !== account.email) { if (validate(email)) throw new Error(validate(email)!); body.email = toRequestValue(email); }
  }
  if (draft.isActive !== null && draft.isActive !== account.isActive) body.is_active = draft.isActive;
  return body;
}
export function buildReset(password: string, confirm: string) {
  if (validateNewPassword(password) || !confirmationMatches(password, confirm)) throw new Error('Revisá la contraseña y su confirmación');
  return { password };
}
