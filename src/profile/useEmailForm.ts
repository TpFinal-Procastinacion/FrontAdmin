import { useEffect, useReducer, useRef, useState, type MutableRefObject } from 'react';
import { useSession } from '../session/useSession';
import { isApiError } from '../api/errors';
import { updateEmail } from './api';
import { normalize, validate } from './email-policy';
import { operationIsCurrent, operationReducer } from './operation';
import { profileCopy as copy } from './copy';
import type { AdminProfile, OperationState, OpIdentity } from './types';
import type { ProfileCoordinator } from './useProfileLoad';

type Verification = 'idle' | 'checking' | 'appliedConfirmed' | 'notApplied';
export function useEmailForm(coordinator: MutableRefObject<ProfileCoordinator>, reload: () => Promise<AdminProfile | null>) {
  const access = useSession(); const accessRef = useRef(access); accessRef.current = access;
  const mounted = useRef(true); const sequence = useRef(0); const verifySequence = useRef(0);
  const [draft, setDraft] = useState<string | null>(null);
  const [operation, dispatch] = useReducer(operationReducer, { kind: 'idle' });
  const [verification, setVerification] = useState<Verification>('idle');
  const savedEmail = access.profile?.email ?? '';
  const value = draft ?? savedEmail;
  const dirty = draft !== null && normalize(draft) !== savedEmail;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function edit(next: string) {
    if (coordinator.current.emailBusy) return;
    setDraft(next); dispatch({ type: 'reset' }); setVerification('idle'); verifySequence.current++;
  }
  function validateBlur() {
    if (coordinator.current.emailBusy || !dirty) return;
    const error = validate(normalize(value));
    if (error) dispatch({ type: 'invalid', field: 'email', code: error });
  }
  async function submit(): Promise<boolean> {
    if (coordinator.current.emailBusy || !dirty) return false;
    const snapshot = accessRef.current.snapshot; const profile = accessRef.current.profile;
    if (snapshot.status !== 'authenticated' || !profile) return false;
    const email = normalize(value);
    const op: OpIdentity = { generation: snapshot.generation, adminId: snapshot.adminId, opId: ++sequence.current };
    dispatch({ type: 'reset' }); dispatch({ type: 'submit', op });
    const invalid = validate(email);
    if (invalid) { dispatch({ type: 'settle', op, result: { kind: 'fieldError', field: 'email', code: invalid } }); return true; }
    coordinator.current.emailBusy = true; coordinator.current.epoch++; coordinator.current.invalidateRead?.(); verifySequence.current++; setVerification('idle');
    const current = () => operationIsCurrent(op, () => accessRef.current.snapshot, sequence.current);
    const settle = (result: Exclude<OperationState, { kind: 'submitting' }>) => { if (mounted.current && current()) dispatch({ type: 'settle', op, result }); };
    try {
      const next = await updateEmail(email, snapshot.generation, { adminId: profile.adminId, username: profile.username });
      if (!current()) return false;
      if (accessRef.current.applyProfile(next, { expectedGeneration: op.generation, expectedAdminId: op.adminId }) !== 'applied') return false;
      if (mounted.current) { setDraft(null); settle({ kind: 'success' }); }
    } catch (error) {
      if (!current()) return false;
      const kind = isApiError(error) ? error.kind : 'invalidResponse';
      if (kind === 'network' || kind === 'server' || kind === 'invalidResponse') settle({ kind: 'uncertain', cause: kind === 'invalidResponse' ? 'invalidBody' : kind });
      else if (kind === 'conflict') settle({ kind: 'fieldError', field: 'email', code: copy.duplicateEmail });
      else if (kind === 'validation') {
        const tooLong = isApiError(error) && error.fieldErrors?.some(({ field, code }) => field === 'email' && code === 'string_too_long');
        settle(tooLong ? { kind: 'fieldError', field: 'email', code: copy.longEmail } : { kind: 'error', error: 'client' });
      }
      else if (kind !== 'aborted' && kind !== 'unauthorized') settle({ kind: 'error', error: kind === 'badRequest' ? 'accountNotEditable' : 'client' });
    } finally { coordinator.current.emailBusy = false; coordinator.current.epoch++; }
    return false;
  }
  async function verify() {
    if (coordinator.current.emailBusy || verification === 'checking') return;
    const id = ++verifySequence.current; const expected = normalize(value);
    setVerification('checking');
    const profile = await reload();
    if (!mounted.current || verifySequence.current !== id) return;
    setVerification(profile ? profile.email === expected ? 'appliedConfirmed' : 'notApplied' : 'idle');
  }
  return { value, dirty, edit, validateBlur, operation, verification, submit, verify, noEmail: access.profile?.email === null };
}
