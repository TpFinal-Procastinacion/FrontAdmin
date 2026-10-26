import { profileCopy as copy } from './copy';
export function validatePassword(current: string, next: string, confirm: string) {
  const errors: Partial<Record<'currentPassword' | 'newPassword' | 'confirm', string>> = {};
  if (current === '') errors.currentPassword = copy.requiredCurrent;
  if (validateNewPassword(next)) errors.newPassword = copy.passwordLength;
  else if (next === current) errors.newPassword = copy.passwordDifferent;
  if (!confirmationMatches(next, confirm)) errors.confirm = copy.passwordMismatch;
  return errors;
}
export function validateNewPassword(next: string): string | null { return [...next].length < 8 || [...next].length > 128 ? copy.passwordLength : null; }
export function confirmationMatches(next: string, confirm: string): boolean { return next === confirm; }
