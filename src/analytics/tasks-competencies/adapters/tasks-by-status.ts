import { ApiError } from '../../../api/errors';
import { readCount, record } from './common';
import { labelFor, sortStatusRows } from '../status-labels';
import type { StatusRow, TaskStatusFilter, TcResult } from '../types';

/**
 * TC3: valida `status_filter` igual al solicitado, `items` array (vacío válido),
 * cada ítem con `status: string | null` y `count` entero >= 0. Un ítem inválido
 * invalida todo el bloque (no se muestran filas parciales). No agrupa estados.
 */
export function adaptTasksByStatus(data: unknown, requested: TaskStatusFilter): Extract<TcResult, { metric: 'TC3' }> {
  const d = record(data);
  if (d.status_filter !== requested) throw new ApiError('invalidResponse');
  if (!Array.isArray(d.items)) throw new ApiError('invalidResponse');
  const rows: StatusRow[] = d.items.map((item: unknown, sourceIndex: number) => {
    const row = record(item);
    const raw = row.status;
    if (typeof raw !== 'string' && raw !== null) throw new ApiError('invalidResponse');
    const count = readCount(row.count);
    return { sourceIndex, raw, label: labelFor(raw), count };
  });
  return { metric: 'TC3', filter: requested, rows: sortStatusRows(rows) };
}
