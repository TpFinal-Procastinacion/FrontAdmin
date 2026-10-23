import type { ApiErrorKind } from '../../api/errors';

export const TC_METRIC_IDS = ['TC1', 'TC2', 'TC3', 'TC4', 'TC5', 'TC6'] as const;
export type TcMetricId = typeof TC_METRIC_IDS[number];

export type GateId = 'P3' | 'P4' | 'E2' | 'E3' | 'E4';

export type TcAvailability =
  | { enabled: false; gates: readonly GateId[]; pendingKind: 'calc' | 'model' | 'individual'; message: string }
  | { enabled: true; reviewRef: string };

export type TaskGroup = 'completed' | 'not-completed';
export type TaskStatusFilter = TaskGroup | 'all';

export type ResourceId =
  | { r: 'tasks-summary'; status: 'all' | TaskGroup }
  | { r: 'tasks-by-status'; status: TaskStatusFilter }
  | { r: 'challenges-summary' };

export interface StatusRow {
  sourceIndex: number;
  raw: string | null;
  label: string;
  count: number;
}

export type TcResult =
  | { metric: 'TC1'; avgTasksPerUser: number | null }
  | { metric: 'TC2'; group: TaskGroup; avgGroupTasksPerUser: number | null }
  | { metric: 'TC3'; filter: TaskStatusFilter; rows: readonly StatusRow[] }
  | { metric: 'TC4'; totalChallenges: number }
  | { metric: 'TC5'; avgChallengesPerUser: number | null }
  | { metric: 'TC6'; avgCompletedChallengesPerUser: number | null };

export type TcBlockErrorKind = Exclude<ApiErrorKind, 'unauthorized' | 'aborted'>;

export type TcBlockView =
  | { kind: 'unavailable'; gates: readonly GateId[]; message: string }
  | { kind: 'loading' }
  | { kind: 'ready'; result: TcResult; consultedAt: number; stale?: { reason: 'network' | 'server' } }
  | { kind: 'empty'; consultedAt: number }
  | { kind: 'error'; error: TcBlockErrorKind; retryable: true }
  | { kind: 'invalidResponse'; retryable: true };

export interface TcFilters {
  tc2: TaskGroup;
  tc3: TaskStatusFilter;
}

export interface TcSessionScope { generation: number; adminId: number; timezone: string }

export interface TcRequestIdentity {
  scope: TcSessionScope;
  resourceKey: string;
  requestId: number;
}

export interface TcBlockState {
  metric: TcMetricId;
  view: TcBlockView;
}

export interface TcDashboardState {
  scope: TcSessionScope;
  filters: TcFilters;
  blocks: Record<TcMetricId, TcBlockState>;
}
