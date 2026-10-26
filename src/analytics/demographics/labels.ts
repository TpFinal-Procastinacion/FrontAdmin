/** Rótulos y orden de género (DD2) — data-model §4 (FR-010, FR-012). */
import { demoCopy } from './copy';
const KNOWN_GENDERS = ['Hombre', 'Mujer', 'No binario'];

export function labelForCountry(raw: string): string {
  return raw === 'sin dato' ? demoCopy.missing : raw.trim() === '' ? demoCopy.unnamed : raw;
}

/** Orden visual sin normalizar el valor que identifica el filtro. */
export function sortCountries<T extends { raw: string; sourceIndex: number; count: number }>(rows: readonly T[]): T[] {
  return [...rows].sort((a, b) => {
    if (a.raw === 'sin dato' && b.raw !== 'sin dato') return 1;
    if (b.raw === 'sin dato' && a.raw !== 'sin dato') return -1;
    return b.count - a.count || a.raw.localeCompare(b.raw, 'es-AR') || a.sourceIndex - b.sourceIndex;
  });
}

export function labelForGender(raw: string): string {
  if (raw === 'sin dato') return demoCopy.missingGender;
  return raw;
}

/** Tres categorías conocidas primero, el resto por nombre, "No informado u otra respuesta" al final. */
export function sortGender<T extends { raw: string; sourceIndex: number }>(rows: readonly T[]): T[] {
  // DP-5: orden fijo, independiente del orden de llegada de las categorías conocidas.
  const rank = (raw: string): number => {
    const known = KNOWN_GENDERS.indexOf(raw);
    return known >= 0 ? known : raw === 'sin dato' ? 4 : 3;
  };
  return [...rows].sort((a, b) => {
    const ra = rank(a.raw);
    const rb = rank(b.raw);
    if (ra !== rb) return ra - rb;
    if (ra === 3) {
      const cmp = a.raw.localeCompare(b.raw, 'es-AR');
      if (cmp !== 0) return cmp;
    }
    return a.sourceIndex - b.sourceIndex;
  });
}
