/** Rótulos y orden de género (DD2) — data-model §4 (FR-010, FR-012). */
const KNOWN_GENDERS = new Set(['Hombre', 'Mujer', 'No binario']);

export function labelForGender(raw: string): string {
  if (raw === 'sin dato') return 'No informado u otra respuesta';
  return raw;
}

/** Tres categorías conocidas primero, el resto por nombre, "No informado u otra respuesta" al final. */
export function sortGender<T extends { raw: string; sourceIndex: number }>(rows: readonly T[]): T[] {
  const rank = (raw: string): number => (KNOWN_GENDERS.has(raw) ? 0 : raw === 'sin dato' ? 2 : 1);
  return [...rows].sort((a, b) => {
    const ra = rank(a.raw);
    const rb = rank(b.raw);
    if (ra !== rb) return ra - rb;
    if (ra === 1) {
      const cmp = a.raw.localeCompare(b.raw, 'es-AR');
      if (cmp !== 0) return cmp;
    }
    return a.sourceIndex - b.sourceIndex;
  });
}
