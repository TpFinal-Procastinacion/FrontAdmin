import type { OperationState, OpIdentity, CurrentSnapshot, ProfileField } from './types';
export type { OpIdentity } from './types';
export type OperationAction = { type: 'submit'; op: OpIdentity } | { type: 'settle'; op: OpIdentity; result: Exclude<OperationState, { kind: 'submitting' }> } | { type: 'reset' } | { type: 'invalid'; field: ProfileField; code: string };
export function sameOperation(a: OpIdentity, b: OpIdentity) { return a.generation === b.generation && a.adminId === b.adminId && a.opId === b.opId; }
export function operationIsCurrent(op: OpIdentity, current: CurrentSnapshot, opId: number): boolean {
  const snapshot = current();
  return snapshot.status === 'authenticated' && !snapshot.sessionAbortSignal.aborted && snapshot.generation === op.generation && snapshot.adminId === op.adminId && op.opId === opId;
}
export function operationReducer(state: OperationState, action: OperationAction): OperationState {
  if (action.type === 'reset') return { kind: 'idle' };
  if (action.type === 'invalid') return state.kind === 'submitting' ? state : { kind: 'fieldError', field: action.field, code: action.code };
  if (action.type === 'submit') return state.kind === 'submitting' ? state : { kind: 'submitting', op: action.op };
  return state.kind === 'submitting' && sameOperation(state.op, action.op) ? action.result : state;
}
