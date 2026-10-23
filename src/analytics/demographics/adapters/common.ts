import { ApiError } from '../../../api/errors';

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('invalidResponse');
  return value as Record<string, unknown>;
}

/** Conteo: entero seguro `>= 0`. `4.0` es válido; strings, decimales, negativos y `NaN` no. */
export function readCount(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new ApiError('invalidResponse');
  return value;
}

/** Porcentaje: número finito en [0, 100], sin coerción de texto (data-model §3). */
export function readPercentage(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) throw new ApiError('invalidResponse');
  return value;
}

const NUMERIC_STRING = /^\d+(\.\d+)?$/;

/**
 * Promedio con rango: `null` es "sin datos"; número finito dentro de `range`, o
 * (si `allowNumericString`) un string que matchea `/^\d+(\.\d+)?$/` cuyo número
 * esté en `range`. Cualquier otro valor es inválido. Nunca se convierte a 0.
 */
export function readAverage(value: unknown, options: { allowNumericString?: boolean; range: readonly [number, number] }): number | null {
  const [min, max] = options.range;
  if (value === null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < min || value > max) throw new ApiError('invalidResponse');
    return value;
  }
  if (options.allowNumericString && typeof value === 'string' && NUMERIC_STRING.test(value)) {
    const num = Number(value);
    if (num < min || num > max) throw new ApiError('invalidResponse');
    return num;
  }
  throw new ApiError('invalidResponse');
}

export interface RawDistRow { sourceIndex: number; raw: string; count: number; percentage: number }

/**
 * Validador común de distribuciones `{ labels, values, percentages }` (DD2,
 * DD3 global): `labels` arreglo de textos; `values`/`percentages` de igual
 * longitud; conteos/porcentajes válidos; coherencia `|pct - count/Σcount*100| <= 0.01`
 * como defensa adicional (DP-4, no exige Σ% = 100). `labels: []` es válido (vacío).
 */
export function readDistribution(data: unknown): RawDistRow[] {
  const body = record(data);
  const labels = body.labels;
  const values = body.values;
  const percentages = body.percentages;
  if (!Array.isArray(labels) || !labels.every((item) => typeof item === 'string')) throw new ApiError('invalidResponse');
  if (!Array.isArray(values) || !Array.isArray(percentages)) throw new ApiError('invalidResponse');
  if (labels.length !== values.length || labels.length !== percentages.length) throw new ApiError('invalidResponse');
  const rows: RawDistRow[] = labels.map((raw, sourceIndex) => ({
    sourceIndex,
    raw,
    count: readCount(values[sourceIndex]),
    percentage: readPercentage(percentages[sourceIndex]),
  }));
  const total = rows.reduce((sum, row) => sum + row.count, 0);
  if (total > 0) {
    for (const row of rows) {
      const expected = (row.count / total) * 100;
      if (Math.abs(row.percentage - expected) > 0.01) throw new ApiError('invalidResponse');
    }
  }
  return rows;
}
