import { useCallback, useEffect, useRef, useState, type MutableRefObject } from 'react';
import { useSession } from '../session/useSession';
import { isApiError } from '../api/errors';
import { fetchProfile } from './api';
import type { ProfileLoad } from './types';

export interface ProfileCoordinator { epoch: number; emailBusy: boolean; invalidateRead?: () => void }
export function useProfileLoad(coordinator: MutableRefObject<ProfileCoordinator>) {
  const access = useSession();
  const accessRef = useRef(access); accessRef.current = access;
  const mounted = useRef(false);
  const sequence = useRef(0);
  const controller = useRef<AbortController | null>(null);
  const [state, setState] = useState<ProfileLoad>({ kind: 'loading', initial: true, requestId: 0, epoch: 0 });
  const reload = useCallback(async (initial = false) => {
    const snapshot = accessRef.current.snapshot;
    if (!mounted.current || snapshot.status !== 'authenticated' || coordinator.current.emailBusy) return null;
    controller.current?.abort();
    const requestController = new AbortController(); controller.current = requestController;
    const requestId = ++sequence.current;
    const epoch = coordinator.current.epoch;
    const guard = { expectedGeneration: snapshot.generation, expectedAdminId: snapshot.adminId };
    const current = () => {
      const latest = accessRef.current.snapshot;
      return mounted.current && !requestController.signal.aborted && !snapshot.sessionAbortSignal.aborted && sequence.current === requestId && coordinator.current.epoch === epoch
        && latest.status === 'authenticated' && latest.generation === snapshot.generation && latest.adminId === snapshot.adminId;
    };
    setState({ kind: 'loading', initial, requestId, epoch });
    try {
      const profile = await fetchProfile(snapshot.generation, requestController.signal);
      if (!current()) return null;
      if (profile.adminId !== snapshot.adminId) {
        accessRef.current.rejectProfile('profileUnavailable', guard); return null;
      }
      const applied = accessRef.current.applyProfile(profile, guard);
      if (applied !== 'applied') return null;
      setState({ kind: 'ready' });
      return profile;
    } catch (error) {
      if (!current() || (isApiError(error) && (error.kind === 'aborted' || error.kind === 'unauthorized'))) return null;
      if (isApiError(error) && (error.kind === 'network' || error.kind === 'server')) setState({ kind: 'error', initial, error: error.kind });
      else accessRef.current.rejectProfile('profileUnavailable', guard);
      return null;
    }
  }, [coordinator]);
  useEffect(() => {
    mounted.current = true;
    coordinator.current.invalidateRead = () => { controller.current?.abort(); setState({ kind: 'ready' }); };
    void reload(true);
    return () => { mounted.current = false; controller.current?.abort(); };
  }, [reload, coordinator]);
  return { state, reload };
}
