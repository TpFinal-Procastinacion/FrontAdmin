import { createContext } from 'react';
import type { AdminProfile } from '../api/adapters/admins';
import type { LoginError, Notice, RejectionReason, SessionSnapshot } from './machine';
import type { ProfileAccess, ProfileGuard } from '../profile/types';

export interface SessionContextValue extends ProfileAccess {
  snapshot: SessionSnapshot;
  /** Perfil completo en memoria (solo UI de 001; no forma parte del snapshot público). */
  profile: AdminProfile | null;
  notice: Notice | null;
  loginError: LoginError | null;
  rejection: RejectionReason | null;
  login: (username: string, password: string) => Promise<void>;
  retry: () => void;
  logout: () => void;
  expire: () => void;
  endSession: (reason: 'passwordChanged', guard?: ProfileGuard) => void;
  rejectProfile: (reason: RejectionReason, guard: ProfileGuard) => void;
}

export const SessionContext = createContext<SessionContextValue | null>(null);
