import type { ApiErrorKind } from '../api/errors';

export const METRIC_IDS = ['M1', 'M2', 'M3', 'M4', 'M5'] as const;
export type MetricId = typeof METRIC_IDS[number];
export interface SessionScope { generation: number; adminId: number; timezone: string }
/** Creada solo desde una selección validada. */
export type QueryKey = string;
export interface RequestIdentity {
  scope: SessionScope; metricId: MetricId; queryKey: QueryKey;
  /** Monotónico dentro del bloque y de este scope. */
  requestId: number;
}
export type ActivePeriod = 'total' | 'day' | 'week' | 'month';
export type ActiveFilter = { period: 'total' } | { period: 'day' | 'week' | 'month'; periodKey: string };
export type RegistrationPeriod = 'last_week' | 'last_month' | 'last_3_months' | 'last_year' | 'all';
export interface AgeRange { minAge: number; maxAge: number }
export type QuerySelection =
  | { metricId: 'M1' | 'M4' }
  | { metricId: 'M2'; filter: ActiveFilter }
  | { metricId: 'M3'; filter: AgeRange }
  | { metricId: 'M5'; filter: { period: RegistrationPeriod } };
export interface ActiveDraft {
  metricId: 'M2'; period: ActivePeriod; day: string; weekAnchorDay: string; month: string;
}
export type DraftFilter = ActiveDraft | { metricId: 'M1' | 'M4' }
  | { metricId: 'M3'; minAge: string; maxAge: string }
  | { metricId: 'M5'; period: RegistrationPeriod | null };
export type FilterValidation = { valid: true } | { valid: false; message: string; field: string };
export interface AppItem { sourceIndex: number; label: string; avgMinutes: number }
export type MetricPayload =
  | { metricId: 'M1'; totalUsers: number }
  | { metricId: 'M2'; activeUsers: number; filter: ActiveFilter }
  | { metricId: 'M3'; avgMinutes: number | null; filter: AgeRange }
  | { metricId: 'M4'; items: readonly AppItem[] }
  | { metricId: 'M5'; period: RegistrationPeriod; items: readonly { month: string; users: number }[] };
export interface SuccessSnapshot {
  scope: SessionScope; queryKey: QueryKey; selection: QuerySelection; payload: MetricPayload;
  outcome: 'value' | 'noData' | 'empty';
  /** Epoch ms al recibir y validar respuesta vigente. */
  consultedAt: number;
}
export type BlockErrorKind = Exclude<ApiErrorKind, 'unauthorized' | 'aborted'>;
export type BlockView =
  | { status: 'unavailable'; reason: 'P2' | 'P7' }
  | { status: 'idle' | 'loading'; selection: QuerySelection }
  | { status: 'ready'; result: SuccessSnapshot }
  | { status: 'stale'; result: SuccessSnapshot; errorKind: 'network' }
  | { status: 'error'; selection: QuerySelection; errorKind: BlockErrorKind }
  | { status: 'invalidFilter' | 'pendingFilter'; retainedPrevious: SuccessSnapshot | null };
export interface MetricState {
  metricId: MetricId; draftFilter: DraftFilter; validation: FilterValidation;
  appliedSelection: QuerySelection | null; activeRequest: RequestIdentity | null;
  lastPresentedSuccess: SuccessSnapshot | null; view: BlockView;
}
export interface DashboardState {
  scope: SessionScope; blocks: Record<MetricId, MetricState>;
  successfulByKey: Readonly<Record<QueryKey, SuccessSnapshot>>;
}
