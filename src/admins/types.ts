import type { AdminProfile } from '../api/adapters/admins';
import type { OpIdentity } from '../profile/operation';
export type AdminAccount = AdminProfile;
export type AccountAccess = 'manageable' | 'protected' | 'unmanageable';
export interface CreateDraft { username: string; email: string; password: string; confirm: string }
export interface EditDraft { email: string | null; isActive: boolean | null }
export interface ResetDraft { password: string; confirm: string }
export interface CreateBody { username: string; password: string; email?: string }
export interface PatchEditBody { email?: string; is_active?: boolean }
export interface PatchResetBody { password: string }
export type ActionKind = 'create' | 'edit' | 'delete' | 'reset';
export type AttemptSnapshot = { username: string; email?: string; is_active?: boolean };
export type OperationState = { kind: 'idle' } | { kind: 'submitting'; op: OpIdentity } | { kind: 'success'; message: string } | { kind: 'error'; message: string } | { kind: 'uncertain'; message: string; attempt: AttemptSnapshot | null; action: ActionKind };
export type OpsByAccount = Record<string, OperationState>;
export type VerifyState = { kind: 'idle' } | { kind: 'checking' } | { kind: 'result'; message: string };
export type DetailLoad = 'loading' | 'ready' | 'error';
export type PanelState = { kind: 'none' } | { kind: 'create' } | { kind: 'account'; account: AdminAccount };
export interface ListLoad { accounts: AdminAccount[]; loading: boolean; loaded: boolean; error: string | null; staleNotice: boolean; requestId: number; epoch: number }
