import type { ApiErrorKind } from '../../api/errors';

export const DEMO_BLOCK_IDS = ['DD1', 'DD2', 'DD3', 'DD4'] as const;
export type DemoBlockId = typeof DEMO_BLOCK_IDS[number];

export type DemoGateId = 'P5' | 'P10';

export type DemoAvailability =
  | { enabled: false; gates: readonly DemoGateId[]; pendingKind: 'origin-data' | 'backend-cache'; message: string }
  | { enabled: true; reviewRef: string };

export type DemoResourceId =
  | { r: 'age-average' }
  | { r: 'gender' };

export interface DistRow {
  sourceIndex: number;
  raw: string;
  label: string;
  count: number;
  percentage: number;
}

export type DemoResult =
  | { metric: 'DD1'; avgAge: number | null }
  | { metric: 'DD2'; rows: readonly DistRow[] };

export type DemoBlockErrorKind = 'network' | 'server' | 'forbidden' | 'client';

export type DemoBlockView =
  | { kind: 'unavailable'; gates: readonly DemoGateId[]; message: string }
  | { kind: 'loading' }
  | { kind: 'ready'; result: DemoResult; consultedAt: number; stale?: { reason: 'network' | 'server' } }
  | { kind: 'empty'; consultedAt: number }
  | { kind: 'error'; error: DemoBlockErrorKind; retryable: true }
  | { kind: 'invalidResponse'; retryable: true };

export interface DemoSessionScope { generation: number; adminId: number; timezone: string }

export interface DemoBlockState {
  metric: DemoBlockId;
  view: DemoBlockView;
}

export interface DemoDashboardState {
  scope: DemoSessionScope;
  blocks: Record<DemoBlockId, DemoBlockState>;
}

/** Mapea el `kind` de `ApiError` (más amplio) al vocabulario de 004 (FR-039). */
export function toDemoErrorKind(kind: ApiErrorKind): DemoBlockErrorKind {
  if (kind === 'network') return 'network';
  if (kind === 'server') return 'server';
  if (kind === 'forbidden') return 'forbidden';
  return 'client';
}
