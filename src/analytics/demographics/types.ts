import type { ApiErrorKind } from '../../api/errors';

export const DEMO_BLOCK_IDS = ['DD1', 'DD2', 'DD3', 'DD4'] as const;
export type DemoBlockId = typeof DEMO_BLOCK_IDS[number];

export type DemoGateId = 'P5' | 'P10';

export type DemoAvailability =
  | { enabled: false; gates: readonly DemoGateId[]; pendingKind: 'origin-data' | 'backend-cache'; message: string }
  | { enabled: true; reviewRef: string };

export type DemoResourceId =
  | { r: 'age-average' }
  | { r: 'gender' }
  | { r: 'device-brands' }
  | { r: 'country-global' }
  | { r: 'country-filtered'; country: string };

export type DemoAvailabilityRegistry = Readonly<Record<DemoBlockId, DemoAvailability>>;
export interface CountryOption { raw: string }
export interface DemoSlot { activeKey: string; requestId: number }

export interface DistRow {
  sourceIndex: number;
  raw: string;
  label: string;
  count: number;
  percentage: number;
}

export type DemoResult =
  | { metric: 'DD1'; avgAge: number | null }
  | { metric: 'DD2'; rows: readonly DistRow[] }
  | { metric: 'DD4'; rows: readonly DistRow[] }
  | { metric: 'DD3'; view: 'global'; rows: readonly DistRow[]; options: readonly CountryOption[] }
  | { metric: 'DD3'; view: 'selected'; country: string; found: false }
  | { metric: 'DD3'; view: 'selected'; country: string; found: true; count: number; percentage: number };

export type DemoBlockErrorKind = 'network' | 'server' | 'forbidden' | 'client';

export type DemoBlockView =
  | { kind: 'unavailable'; gates: readonly DemoGateId[]; message: string }
  | { kind: 'loading' }
  | { kind: 'ready'; result: DemoResult; consultedAt: number; stale?: { reason: 'network' | 'server' } }
  | { kind: 'empty'; consultedAt: number; stale?: { reason: 'network' | 'server' } }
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
  filters: { country: string | null };
  slots: Partial<Record<DemoResourceId['r'], DemoSlot>>;
  countryView: DemoBlockView | null;
}

/** Mapea el `kind` de `ApiError` (más amplio) al vocabulario de 004 (FR-039). */
export function toDemoErrorKind(kind: ApiErrorKind): DemoBlockErrorKind {
  if (kind === 'network') return 'network';
  if (kind === 'server') return 'server';
  if (kind === 'forbidden') return 'forbidden';
  return 'client';
}
