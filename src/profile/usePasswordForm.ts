import { useEffect, useReducer, useRef, useState } from 'react';
import { useSession } from '../session/useSession';
import { isApiError } from '../api/errors';
import { changePassword } from './api';
import { validatePassword } from './password-rules';
import { operationIsCurrent, operationReducer } from './operation';
import { profileCopy as copy } from './copy';
import type { OperationState, OpIdentity, ProfileField } from './types';

export function usePasswordForm() {
  const access = useSession(); const accessRef = useRef(access); accessRef.current = access;
  const mounted = useRef(true); const sequence = useRef(0); const lock = useRef(false);
  const [values, setValues] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [operation, dispatch] = useReducer(operationReducer, { kind: 'idle' });
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  function edit(field: keyof typeof values, value: string) {
    if (lock.current) return;
    setValues((previous) => ({ ...previous, [field]: value })); dispatch({ type: 'reset' });
  }
  async function submit(): Promise<ProfileField | null> {
    if (lock.current) return null;
    const snapshot = accessRef.current.snapshot;
    if (snapshot.status !== 'authenticated') return null;
    const op: OpIdentity = { generation: snapshot.generation, adminId: snapshot.adminId, opId: ++sequence.current };
    dispatch({ type: 'reset' }); dispatch({ type: 'submit', op });
    const errors = validatePassword(values.currentPassword, values.newPassword, values.confirm);
    const first = (['currentPassword', 'newPassword', 'confirm'] as const).find((field) => errors[field]);
    if (first) { dispatch({ type: 'settle', op, result: { kind: 'fieldError', field: first, code: errors[first]! } }); return first; }
    lock.current = true;
    const current = () => operationIsCurrent(op, () => accessRef.current.snapshot, sequence.current);
    const settle = (result: Exclude<OperationState, { kind: 'submitting' }>) => { if (mounted.current && current()) dispatch({ type: 'settle', op, result }); };
    try {
      await changePassword(values.currentPassword, values.newPassword, snapshot.generation);
      if (!current()) return null;
      if (mounted.current) setValues({ currentPassword: '', newPassword: '', confirm: '' });
      accessRef.current.endSession('passwordChanged', { expectedGeneration: op.generation, expectedAdminId: op.adminId });
    } catch (error) {
      if (!current()) return null;
      const kind = isApiError(error) ? error.kind : 'invalidResponse';
      if (kind === 'network' || kind === 'server' || kind === 'invalidResponse') settle({ kind: 'uncertain', cause: kind === 'invalidResponse' ? 'invalidBody' : kind });
      else if (kind === 'forbidden') settle({ kind: 'fieldError', field: 'currentPassword', code: copy.wrongCurrent });
      else if (kind === 'validation') {
        const currentField = isApiError(error) && error.fieldErrors?.some(({ field }) => field === 'current_password');
        settle({ kind: 'fieldError', field: currentField ? 'currentPassword' : 'newPassword', code: currentField ? copy.invalidCurrent : isApiError(error) && error.textDetail ? copy.passwordDifferent : copy.passwordLength });
      } else if (kind !== 'aborted' && kind !== 'unauthorized') settle({ kind: 'error', error: kind === 'badRequest' ? 'accountNotEditable' : 'client' });
    } finally { lock.current = false; }
    return null;
  }
  return { values, edit, operation, submit };
}
