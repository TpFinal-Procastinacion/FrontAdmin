import { ApiError } from '../../../api/errors';
import { readAverage } from './common';
import type { DemoResult } from '../types';

/** DD1 — promedio de edad: `null` válido; número/texto numérico en [0, 120] (DP-1). */
export function adaptAgeAverage(data: unknown): DemoResult {
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new ApiError('invalidResponse');
  const body = data as Record<string, unknown>;
  if (!('avg_age' in body)) throw new ApiError('invalidResponse');
  const avgAge = readAverage(body.avg_age, { allowNumericString: true, range: [0, 120] });
  return { metric: 'DD1', avgAge };
}

