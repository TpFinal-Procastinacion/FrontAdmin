import type { ActiveDraft, ActiveFilter, FilterValidation, QuerySelection } from './types';
import { formatMonth } from './formatters';

const pad = (n: number) => String(n).padStart(2, '0');
export const localDay = (date = new Date()) => `${String(date.getFullYear()).padStart(4, '0')}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
function calendarDate(year: number, month: number, day: number): Date {
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  return date;
}
function parseDay(key: string): Date | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [y, m, d] = key.split('-').map(Number);
  const date = calendarDate(y, m, d);
  return y >= 1 && date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d ? date : null;
}
/** UTC se usa solo como aritmética de calendario; nunca convierte la fecha del teléfono. */
export function isoWeekKey(day: string): string {
  const date = parseDay(day);
  if (!date) return '';
  date.setUTCDate(date.getUTCDate() + 4 - (date.getUTCDay() || 7));
  const year = date.getUTCFullYear();
  const first = calendarDate(year, 1, 1);
  const week = Math.ceil(((date.getTime() - first.getTime()) / 86_400_000 + 1) / 7);
  return `${String(year).padStart(4, '0')}-${pad(week)}`;
}
export function validISOWeek(key: string): boolean {
  if (!/^\d{4}-\d{2}$/.test(key)) return false;
  const [year, week] = key.split('-').map(Number);
  const last = Number(isoWeekKey(`${String(year).padStart(4, '0')}-12-28`).slice(-2));
  return year >= 1 && week >= 1 && week <= last;
}
export function activeDraft(now = new Date()): ActiveDraft {
  const day = localDay(now);
  return { metricId: 'M2', period: 'total', day, weekAnchorDay: day, month: day.slice(0, 7) };
}
export type ActiveValidation = { valid: true; selection: Extract<QuerySelection, { metricId: 'M2' }> } | Extract<FilterValidation, { valid: false }>;
export function validateActiveDraft(draft: ActiveDraft, now = new Date()): ActiveValidation {
  if (draft.period === 'total') return { valid: true, selection: { metricId: 'M2', filter: { period: 'total' } } };
  const today = localDay(now);
  const field = draft.period === 'week' ? 'weekAnchorDay' : draft.period === 'month' ? 'month' : 'day';
  const raw = draft[field];
  const invalid = (message: string): ActiveValidation => ({ valid: false, field, message });
  if (!raw) return invalid('Elegí una fecha para consultar');
  let periodKey: string;
  let currentKey: string;
  if (draft.period === 'month') {
    if (!/^\d{4}-\d{2}$/.test(raw) || !parseDay(`${raw}-01`)) return invalid('Elegí un mes válido');
    periodKey = raw; currentKey = today.slice(0, 7);
  } else {
    if (!parseDay(raw)) return invalid('Elegí una fecha válida');
    periodKey = draft.period === 'week' ? isoWeekKey(raw) : raw;
    currentKey = draft.period === 'week' ? isoWeekKey(today) : today;
  }
  if (periodKey > currentKey) return invalid('No se pueden consultar períodos futuros');
  return { valid: true, selection: { metricId: 'M2', filter: { period: draft.period, periodKey } } };
}
function displayDay(key: string): string {
  const [y, m, d] = key.split('-');
  return `${d}/${m}/${y}`;
}
export function describeActiveFilter(filter: ActiveFilter): string {
  if (filter.period === 'total') return 'Todo el historial';
  if (filter.period === 'day') return `Día ${displayDay(filter.periodKey)}`;
  if (filter.period === 'month') return `Mes: ${formatMonth(filter.periodKey)}`;
  const [year, week] = filter.periodKey.split('-').map(Number);
  const monday = calendarDate(year, 1, 4);
  monday.setUTCDate(monday.getUTCDate() - ((monday.getUTCDay() || 7) - 1) + (week - 1) * 7);
  const sunday = new Date(monday.getTime()); sunday.setUTCDate(sunday.getUTCDate() + 6);
  const label = (date: Date) => `${pad(date.getUTCDate())}/${pad(date.getUTCMonth() + 1)}/${date.getUTCFullYear()}`;
  return `Semana ${pad(week)} de ${year} (${label(monday)} al ${label(sunday)})`;
}
export function includesToday(filter: ActiveFilter, now = new Date()): boolean {
  if (filter.period === 'total') return false;
  const today = localDay(now);
  return filter.periodKey === (filter.period === 'day' ? today : filter.period === 'month' ? today.slice(0, 7) : isoWeekKey(today));
}
