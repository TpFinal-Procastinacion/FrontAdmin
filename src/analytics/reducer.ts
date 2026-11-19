import { availability } from './availability';
import { scopeKey } from './query-keys';
import { METRIC_IDS, type BlockErrorKind, type DashboardState, type DraftFilter, type FilterValidation, type MetricId, type MetricPayload, type MetricState, type QuerySelection, type RequestIdentity, type SessionScope, type SuccessSnapshot } from './types';

export function createDashboardState(scope: SessionScope, now = new Date()): DashboardState {
  const pad = (n: number) => String(n).padStart(2, '0');
  const day = `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
  const blocks = {} as Record<MetricId, MetricState>;
  for (const metricId of METRIC_IDS) {
    const selection: QuerySelection = metricId === 'M2' ? { metricId, filter: { period: 'total' } }
      : metricId === 'M3' ? { metricId, filter: { minAge: 0, maxAge: 120 } }
      : metricId === 'M5' ? { metricId, filter: { period: 'all' } } : { metricId };
    const draft: DraftFilter = metricId === 'M2' ? { metricId, period: 'total', day, weekAnchorDay: day, month: day.slice(0, 7) }
      : metricId === 'M3' ? { metricId, minAge: '0', maxAge: '120' }
      : metricId === 'M5' ? { metricId, period: 'all' } : { metricId };
    blocks[metricId] = {
      metricId, draftFilter: draft, validation: { valid: true }, appliedSelection: selection,
      activeRequest: null, lastPresentedSuccess: null,
      view: availability[metricId].enabled ? { status: 'idle', selection } : { status: 'unavailable', reason: availability[metricId].reason! },
    };
  }
  return { scope, blocks, successfulByKey: {} };
}

export type AnalyticsEvent =
  | { type: 'QUERY_STARTED'; identity: RequestIdentity; selection: QuerySelection }
  | { type: 'QUERY_SUCCESS'; identity: RequestIdentity; payload: MetricPayload; consultedAt: number }
  | { type: 'QUERY_ERROR'; identity: RequestIdentity; errorKind: BlockErrorKind }
  | { type: 'QUERY_ABORTED'; identity: RequestIdentity }
  | { type: 'DRAFT_INVALID' | 'CUSTOM_RANGE_PENDING'; metricId: MetricId; draft: DraftFilter; validation: FilterValidation }
  | { type: 'AUTO_FILTER_UNCHANGED'; metricId: MetricId; draft: DraftFilter }
  | { type: 'SESSION_CLEARED' };

export function analyticsReducer(state: DashboardState, event: AnalyticsEvent): DashboardState {
  if (event.type === 'SESSION_CLEARED') return createDashboardState(state.scope);
  const id = 'identity' in event ? event.identity.metricId : event.metricId;
  const block = state.blocks[id];
  if (block.view.status === 'unavailable') return state;
  const update = (next: MetricState, successes = state.successfulByKey): DashboardState => ({ ...state, blocks: { ...state.blocks, [id]: next }, successfulByKey: successes });
  if (event.type === 'AUTO_FILTER_UNCHANGED') return update({ ...block, draftFilter: event.draft, validation: { valid: true } });
  if (event.type === 'DRAFT_INVALID' || event.type === 'CUSTOM_RANGE_PENDING') {
    return update({ ...block, draftFilter: event.draft, validation: event.validation, activeRequest: null,
      view: { status: event.type === 'DRAFT_INVALID' ? 'invalidFilter' : 'pendingFilter', retainedPrevious: block.lastPresentedSuccess } });
  }
  if (!('identity' in event) || scopeKey(state.scope) !== scopeKey(event.identity.scope)) return state;
  if (event.type === 'QUERY_STARTED') return update({ ...block, validation: { valid: true }, appliedSelection: event.selection, activeRequest: event.identity, view: { status: 'loading', selection: event.selection } });
  const active = block.activeRequest;
  if (!active || active.requestId !== event.identity.requestId || active.queryKey !== event.identity.queryKey || scopeKey(active.scope) !== scopeKey(event.identity.scope)) return state;
  const selection = block.appliedSelection!;
  if (event.type === 'QUERY_SUCCESS') {
    if (event.payload.metricId !== id) return state;
    const payload = event.payload;
    const outcome = payload.metricId === 'M3' && payload.avgMinutes === null ? 'noData'
      : (payload.metricId === 'M4' || payload.metricId === 'M5') && !payload.items.length ? 'empty' : 'value';
    const result: SuccessSnapshot = { scope: state.scope, queryKey: active.queryKey, selection, payload, outcome, consultedAt: event.consultedAt };
    return update({ ...block, activeRequest: null, lastPresentedSuccess: result, view: { status: 'ready', result } }, { ...state.successfulByKey, [active.queryKey]: result });
  }
  if (event.type === 'QUERY_ABORTED') return update({ ...block, activeRequest: null, view: { status: 'idle', selection } });
  const previous = state.successfulByKey[active.queryKey];
  return update({ ...block, activeRequest: null, view: event.errorKind === 'network' && previous
    ? { status: 'stale', result: previous, errorKind: 'network' }
    : { status: 'error', selection, errorKind: event.errorKind } });
}
