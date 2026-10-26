import type { ApiError } from '../api/errors';
import type { AdminProfile } from '../api/adapters/admins';
import type { SessionSnapshot } from '../session/machine';
export type { AdminProfile };
export interface ProfileGuard { expectedGeneration: number; expectedAdminId: number }
export interface ProfileAccess {
  profile: AdminProfile | null;
  applyProfile: (next: AdminProfile, guard: ProfileGuard) => 'applied' | 'discarded' | 'rejected';
}
export interface OpIdentity { generation: number; adminId: number; opId: number }
export type ProfileField = 'email' | 'currentPassword' | 'newPassword' | 'confirm';
export type OperationState =
  | { kind: 'idle' }
  | { kind: 'submitting'; op: OpIdentity }
  | { kind: 'success' }
  | { kind: 'fieldError'; field: ProfileField; code: string }
  | { kind: 'error'; error: 'client' | 'accountNotEditable' }
  | { kind: 'uncertain'; cause: 'network' | 'server' | 'invalidBody' };
export type ProfileLoad =
  | { kind: 'loading'; initial: boolean; requestId: number; epoch: number }
  | { kind: 'ready' }
  | { kind: 'error'; initial: boolean; error: 'network' | 'server' | 'invalidResponse' };
export type NormalizedApiError = Pick<ApiError, 'kind' | 'fieldErrors' | 'textDetail'>;
export type CurrentSnapshot = () => SessionSnapshot;
