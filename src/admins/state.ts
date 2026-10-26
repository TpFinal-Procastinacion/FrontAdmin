import type { AdminAccount, ListLoad } from './types';
export const initialList: ListLoad = { accounts: [], loading: false, loaded: false, error: null, staleNotice: false, requestId: 0, epoch: 0 };
export type ListAction = { type: 'start'; requestId: number } | { type: 'loaded'; requestId: number; epoch: number; accounts: AdminAccount[] } | { type: 'failed'; requestId: number; epoch: number; message: string; forbidden: boolean } | { type: 'upsert'; account: AdminAccount } | { type: 'remove'; username: string };
export function listReducer(state: ListLoad, action: ListAction): ListLoad {
  if (action.type === 'start') return { ...state, loading: true, requestId: action.requestId };
  if (action.type === 'upsert') return { ...state, loading: false, epoch: state.epoch + 1, accounts: [...state.accounts.filter(a => a.username !== action.account.username), action.account] };
  if (action.type === 'remove') return { ...state, epoch: state.epoch + 1, accounts: state.accounts.filter(a => a.username !== action.username) };
  if (action.requestId !== state.requestId || action.epoch !== state.epoch) return state;
  if (action.type === 'loaded') return { ...state, accounts: action.accounts, loading: false, loaded: true, error: null, staleNotice: false };
  return { ...state, loading: false, accounts: action.forbidden ? [] : state.accounts, loaded: action.forbidden ? false : state.loaded, error: action.message, staleNotice: state.loaded && !action.forbidden };
}
