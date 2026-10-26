import { requestProtected, requestProtectedMutation } from '../api/client';
import { adaptProfile, adaptUpdatedPassword } from './adapters';
import { toRequestValue } from './email-policy';
export async function fetchProfile(expectedGeneration: number, signal: AbortSignal) {
  return adaptProfile(await requestProtected('/api/admin/admins/me', { expectedGeneration, signal }));
}
export async function updateEmail(email: string, expectedGeneration: number, expected: { adminId: number; username: string }) {
  return adaptProfile(await requestProtectedMutation('/api/admin/admins/me', { method: 'PATCH', body: { email: toRequestValue(email) }, expectedGeneration, forbidden: 'global' }), expected);
}
export async function changePassword(current: string, next: string, expectedGeneration: number) {
  return adaptUpdatedPassword(await requestProtectedMutation('/api/admin/admins/me/password', { method: 'PATCH', body: { current_password: current, new_password: next }, expectedGeneration, forbidden: 'caller' }));
}
