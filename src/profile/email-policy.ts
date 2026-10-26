import { profileCopy as copy } from './copy';
export function normalize(raw: string): string { return raw.trim(); }
export function validate(value: string): string | null {
  if (value === '') return copy.requiredEmail;
  const parts = value.split('@');
  const hasControl = [...value].some((character) => character.charCodeAt(0) < 32 || (character.charCodeAt(0) >= 127 && character.charCodeAt(0) <= 159));
  if (parts.length !== 2 || /\s/u.test(value) || hasControl) return copy.invalidEmail;
  const [local, domain] = parts;
  if (!local || local.startsWith('.') || local.endsWith('.') || local.includes('..') || !domain.includes('.') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) return copy.invalidEmail;
  return [...value].length > 255 ? copy.longEmail : null;
}
export function toRequestValue(raw: string): string {
  const value = normalize(raw);
  if (validate(value)) throw new Error('Email inválido');
  return value;
}
