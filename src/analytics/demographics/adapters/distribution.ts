import { readDistribution } from './common';
import { labelForGender, sortGender } from '../labels';
import type { DemoResult, DistRow } from '../types';

/** DD2 — género: etiquetas conocidas iguales; el resto → "No informado u otra respuesta". */
export function adaptGender(data: unknown): DemoResult {
  const raw = sortGender(readDistribution(data));
  const rows: DistRow[] = raw.map((row) => ({ ...row, label: labelForGender(row.raw) }));
  return { metric: 'DD2', rows };
}

export function adaptDeviceBrands(data: unknown): DemoResult {
  const rows = readDistribution(data).map((row) => ({
    ...row, label: row.raw === 'sin dato' || row.raw.trim() === '' ? 'Sin marca informada' : row.raw,
  }));
  return { metric: 'DD4', rows };
}
