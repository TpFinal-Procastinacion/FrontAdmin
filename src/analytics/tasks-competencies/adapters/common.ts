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

const NUMERIC_STRING = /^\d+(\.\d+)?$/;

/**
 * Promedio: número finito `>= 0`, o (si `allowNumericString`) un string que matchea
 * `/^\d+(\.\d+)?$/`. `null` es "sin datos" y se devuelve tal cual. Cualquier otro tipo,
 * negativo, `NaN` o ausente es inválido. Nunca se convierte a 0.
 */
export function readAverage(value: unknown, options: { allowNumericString?: boolean } = {}): number | null {
  if (value === null) return null;
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0) throw new ApiError('invalidResponse');
    return value;
  }
  if (options.allowNumericString && typeof value === 'string' && NUMERIC_STRING.test(value)) {
    return Number(value);
  }
  throw new ApiError('invalidResponse');
}
