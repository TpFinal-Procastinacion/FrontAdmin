import { ApiError } from '../api/errors';
import type { ActionKind } from './types';
export function errorMessage(error: unknown, action?: ActionKind, role?: 'Admin' | 'SUPERADMIN'): string {
  if (!(error instanceof ApiError)) return 'No se pudo completar la solicitud';
  if (error.kind === 'forbidden') return role === 'SUPERADMIN' ? 'Esta cuenta está protegida' : 'No tenés permiso para realizar esta acción';
  if (error.kind === 'notFound') return 'Esa cuenta ya no existe';
  if (error.kind === 'conflict' && action === 'create') return 'El usuario o el email pueden estar en uso';
  if (error.kind === 'conflict' && action === 'edit') return 'Ese email ya está en uso';
  if (error.kind === 'validation') {
    const field = error.fieldErrors?.[0]?.field;
    const code = error.fieldErrors?.[0]?.code;
    const length = code === 'string_too_short' || code === 'string_too_long';
    if (field === 'password' && length) return 'Revisá la contraseña: usá entre 8 y 128 caracteres';
    if (field === 'username' && length) return 'Revisá el usuario: usá entre 3 y 100 caracteres';
    if (field === 'username' && code === 'username_reserved') return 'Ese usuario está reservado';
    if (field === 'email' && code === 'string_too_long') return 'El email es demasiado largo';
    return 'Revisá los campos e intentá nuevamente';
  }
  return 'No se pudo completar la solicitud. Intentá nuevamente';
}
export function isUncertain(error: unknown) { return error instanceof ApiError && (['network', 'server'].includes(error.kind) || (error.kind === 'invalidResponse' && (error.status === undefined || error.status < 300))); }
