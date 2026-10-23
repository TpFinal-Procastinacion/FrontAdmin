/** Rótulos y orden determinista de TC3 (FR-009, FR-010, FR-011, R6). */
import type { StatusRow } from './types';

export function labelFor(raw: string | null): string {
  if (raw === null) return 'No informado';
  if (raw === 'completed') return 'Completada';
  if (raw === 'pending') return 'Pendiente';
  return raw;
}

/**
 * Orden: `completed`, `pending`, resto por nombre ascendente (es-AR, desempate
 * por `sourceIndex`), `null` al final. No ordena por conteo.
 */
export function sortStatusRows(rows: readonly StatusRow[]): StatusRow[] {
  const rank = (raw: string | null): number => (raw === 'completed' ? 0 : raw === 'pending' ? 1 : raw === null ? 3 : 2);
  return [...rows].sort((a, b) => {
    const ra = rank(a.raw);
    const rb = rank(b.raw);
    if (ra !== rb) return ra - rb;
    if (ra === 2) {
      const cmp = (a.raw ?? '').localeCompare(b.raw ?? '', 'es-AR');
      if (cmp !== 0) return cmp;
    }
    return a.sourceIndex - b.sourceIndex;
  });
}
