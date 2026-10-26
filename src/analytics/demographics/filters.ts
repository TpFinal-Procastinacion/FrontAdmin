import type { CountryOption } from './types';

/** DP-2: recibe las filas en su orden de presentación; nunca normaliza el valor enviado. */
export function countryOptions(rows: readonly { raw: string }[], selected: string | null = null): CountryOption[] {
  const values = new Set(rows.filter(({ raw }) => raw !== 'sin dato' && raw.trim() !== '').map(({ raw }) => raw));
  if (selected !== null && selected !== 'sin dato' && selected.trim() !== '') values.add(selected);
  return [...values].map((raw) => ({ raw }));
}
