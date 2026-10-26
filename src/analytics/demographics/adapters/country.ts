import { ApiError } from '../../../api/errors';
import { readCount, readDistribution, readPercentage, record } from './common';
import { labelForCountry, sortCountries } from '../labels';
import { countryOptions } from '../filters';
import type { DemoResourceId, DemoResult } from '../types';

export function adaptCountryGlobal(data: unknown): DemoResult {
  const rows = sortCountries(readDistribution(data)).map((row) => ({ ...row, label: labelForCountry(row.raw) }));
  return { metric: 'DD3', view: 'global', rows, options: countryOptions(rows) };
}

export function adaptCountryFiltered(data: unknown, resource: DemoResourceId): DemoResult {
  if (resource.r !== 'country-filtered') throw new ApiError('invalidResponse');
  const body = record(data);
  const { labels, values, percentages } = body;
  if (!Array.isArray(labels) || !Array.isArray(values) || !Array.isArray(percentages)
    || labels.length !== values.length || labels.length !== percentages.length || labels.length > 1) {
    throw new ApiError('invalidResponse');
  }
  if (labels.length === 0) return { metric: 'DD3', view: 'selected', country: resource.country, found: false };
  if (labels[0] !== resource.country) throw new ApiError('invalidResponse');
  // El porcentaje conserva el denominador global: no se recalcula sobre esta fila.
  return { metric: 'DD3', view: 'selected', country: resource.country, found: true,
    count: readCount(values[0]), percentage: readPercentage(percentages[0]) };
}
