import { ApiError } from '../api/errors';
import type { MetricPayload, QuerySelection } from './types';

export function adaptTotal(data: unknown): MetricPayload {
  return { metricId: 'M1', totalUsers: count(record(data).total_users) };
}

export function adaptActive(data: unknown, selection: QuerySelection): MetricPayload {
  if (selection.metricId !== 'M2') throw new ApiError('invalidResponse');
  const d = record(data);
  const filter = selection.filter;
  if (filter.period === 'total') {
    if (('period' in d && d.period !== 'total') || ('period_key' in d && d.period_key !== null)) throw new ApiError('invalidResponse');
  } else if (d.period !== filter.period || d.period_key !== filter.periodKey) throw new ApiError('invalidResponse');
  return { metricId: 'M2', activeUsers: count(d.active_users), filter };
}

export function adaptTopApps(data: unknown): Extract<MetricPayload, { metricId: 'M4' }> {
  const d = record(data);
  if (!Array.isArray(d.labels) || !Array.isArray(d.values) || d.labels.length !== d.values.length
    || d.labels.length > 5 || ('percentages' in d && d.percentages !== null)) {
    throw new ApiError('invalidResponse');
  }
  const values: unknown[] = d.values;
  const items = d.labels.map((label: unknown, sourceIndex: number) => {
    if (typeof label !== 'string' || label.trim() === '') throw new ApiError('invalidResponse');
    return { sourceIndex, label: label === 'sin dato' ? 'No informado' : label, avgMinutes: minutes(values[sourceIndex]) };
  });
  return { metricId: 'M4', items };
}

export function record(value: unknown): Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new ApiError('invalidResponse');
  return value as Record<string, unknown>;
}
export function count(value: unknown): number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0) throw new ApiError('invalidResponse');
  return value;
}
export function minutes(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new ApiError('invalidResponse');
  return value;
}

export function adaptScreenTime(data: unknown, selection: QuerySelection): MetricPayload {
  if (selection.metricId !== 'M3') throw new ApiError('invalidResponse');
  const d = record(data);
  const { minAge, maxAge } = selection.filter;
  if (d.age_range !== `${minAge}-${maxAge}`) throw new ApiError('invalidResponse');
  return { metricId: 'M3', filter: selection.filter, avgMinutes: d.avg_minutes === null ? null : minutes(d.avg_minutes) };
}

export function adaptRegistration(data: unknown, selection: QuerySelection): MetricPayload {
  if (selection.metricId !== 'M5') throw new ApiError('invalidResponse');
  const d = record(data);
  if (d.period !== selection.filter.period || !Array.isArray(d.labels) || !Array.isArray(d.values)
    || d.labels.length !== d.values.length || ('percentages' in d && d.percentages !== null)) throw new ApiError('invalidResponse');
  const values: unknown[] = d.values;
  const seen = new Set<string>();
  const items = d.labels.map((month: unknown, i: number) => {
    if (typeof month !== 'string' || !/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month) || month.startsWith('0000') || seen.has(month)) throw new ApiError('invalidResponse');
    seen.add(month);
    return { month, users: count(values[i]) };
  }).sort((a, b) => a.month.localeCompare(b.month));
  return { metricId: 'M5', period: selection.filter.period, items };
}
