import { useCallback, useEffect, useRef, useState } from 'react';
import { useSession } from '../session/useSession';
import { operationIsCurrent } from '../profile/operation';
import { ApiError } from '../api/errors';
import * as api from './api';
import { errorMessage, isUncertain } from './error-messages';
import { successMessages, verificationWarning } from './copy';
import { initialList, listReducer, type ListAction } from './state';
import type { ActionKind, AdminAccount, AttemptSnapshot, CreateBody, OperationState, PatchEditBody, PatchResetBody } from './types';
const idle: OperationState = { kind: 'idle' };
export function useAccounts() {
  const { snapshot } = useSession();
  const live = useRef(snapshot); live.current = snapshot;
  const mounted = useRef(false);
  const forbidden = useRef(false);
  const [list, setList] = useState(initialList); const listRef = useRef(initialList);
  const dispatch = useCallback((action: ListAction) => { listRef.current = listReducer(listRef.current, action); setList(listRef.current); }, []);
  const [ops, setOps] = useState<Record<string, OperationState>>({});
  const locks = useRef(new Set<string>());
  const sequence = useRef(0); const listSequence = useRef(0);
  const read = useRef<AbortController>(); const detailRead = useRef<AbortController>();
  const detailSequence = useRef(0);
  const verificationReads = useRef(new Map<string, AbortController>());
  const [verify, setVerify] = useState<Record<string, string>>({});
  const [checking, setChecking] = useState<Record<string, boolean>>({});
  const reload = useCallback(async () => {
    const current = live.current; if (current.status !== 'authenticated') return;
    read.current?.abort(); const controller = new AbortController(); read.current = controller;
    const requestId = ++listSequence.current; const epoch = listRef.current.epoch;
    dispatch({ type: 'start', requestId });
    try {
      const accounts = await api.listAccounts(current.generation, controller.signal);
      if (mounted.current && live.current === current && !controller.signal.aborted && requestId === listRef.current.requestId && epoch === listRef.current.epoch) { forbidden.current = false; dispatch({ type: 'loaded', requestId, epoch, accounts }); }
    } catch (error) {
      if (!mounted.current || controller.signal.aborted || live.current !== current || requestId !== listRef.current.requestId || epoch !== listRef.current.epoch || (error instanceof ApiError && ['aborted', 'unauthorized'].includes(error.kind))) return;
      const denied = error instanceof ApiError && error.kind === 'forbidden';
      if (denied) { forbidden.current = true; setOps({}); setVerify({}); }
      const message = denied ? 'No tenés permiso para ver esta sección' : error instanceof ApiError && error.kind === 'network' ? 'No se pudo conectar para consultar las cuentas' : error instanceof ApiError && error.kind === 'invalidResponse' ? 'No se pudo interpretar la lista de cuentas' : 'No se pudo actualizar la lista. Intentá más tarde';
      dispatch({ type: 'failed', requestId, epoch, forbidden: denied, message });
    }
  }, [dispatch]);
  useEffect(() => { mounted.current = true; void reload(); const verifications = verificationReads.current; return () => { mounted.current = false; read.current?.abort(); detailRead.current?.abort(); for (const controller of verifications.values()) controller.abort(); }; }, [reload]);
  const detail = async (account: AdminAccount) => {
    const current = live.current; if (current.status !== 'authenticated') return null;
    detailRead.current?.abort(); const controller = new AbortController(); detailRead.current = controller; const id = ++detailSequence.current; const epoch = listRef.current.epoch;
    const valid = () => mounted.current && !forbidden.current && live.current === current && epoch === listRef.current.epoch && id === detailSequence.current && !controller.signal.aborted;
    try { const result = await api.getAccount(account, current.generation, controller.signal); if (!valid()) return null; read.current?.abort(); dispatch({ type: 'upsert', account: result }); return result; }
    catch (error) { if (valid()) throw error; return null; }
  };
  const cancelDetail = () => { detailRead.current?.abort(); ++detailSequence.current; };
  const mutate = async (action: ActionKind, account: AdminAccount | null, body?: CreateBody | PatchEditBody | PatchResetBody): Promise<boolean> => {
    const current = live.current; const key = account ? `account:${account.username}` : '$create';
    if (current.status !== 'authenticated' || forbidden.current || locks.current.has(key)) return false;
    locks.current.add(key); const op = { generation: current.generation, adminId: current.adminId, opId: ++sequence.current };
    verificationReads.current.get(key)?.abort(); verificationReads.current.delete(key);
    setChecking(previous => ({ ...previous, [key]: false }));
    const currentOperation = () => mounted.current && !forbidden.current && operationIsCurrent(op, () => live.current, op.opId);
    setOps(previous => ({ ...previous, [key]: { kind: 'submitting', op } }));
    setVerify(previous => ({ ...previous, [key]: '' }));
    try {
      let result: AdminAccount | undefined;
      if (action === 'create') result = await api.createAccount(body as CreateBody, current.generation);
      else if (action === 'delete') await api.deleteAccount(account!, current.generation);
      else result = await api.patchAccount(account!, body as PatchEditBody, current.generation);
      if (!currentOperation()) return false;
      if (result) dispatch({ type: 'upsert', account: result }); else dispatch({ type: 'remove', username: account!.username });
      setOps(previous => ({ ...previous, [key]: { kind: 'success', message: successMessages[action] } }));
      void reload(); return true;
    } catch (error) {
      if (!currentOperation() || (error instanceof ApiError && ['aborted', 'unauthorized'].includes(error.kind))) return false;
      let attempt: AttemptSnapshot | null = null;
      if (action !== 'reset') {
        attempt = { username: account?.username ?? (body as CreateBody).username };
        if (action === 'edit') {
          const edit = body as PatchEditBody;
          if (typeof edit.email === 'string') attempt.email = edit.email;
          if (typeof edit.is_active === 'boolean') attempt.is_active = edit.is_active;
        }
      }
      const result: OperationState = isUncertain(error) ? { kind: 'uncertain', action, attempt, message: 'No pudimos confirmar el resultado. Podés comprobar el estado o volver a intentarlo manualmente.' } : { kind: 'error', message: errorMessage(error, action) };
      if (action === 'reset' && result.kind === 'uncertain') result.message = 'No pudimos confirmar el restablecimiento. Podés cerrar o volver a enviarlo manualmente.';
      setOps(previous => ({ ...previous, [key]: result }));
      if (error instanceof ApiError && error.kind === 'notFound') { dispatch({ type: 'remove', username: account!.username }); void reload(); }
      return false;
    } finally { locks.current.delete(key); }
  };
  const check = async (key: string, attempt: AttemptSnapshot, action: ActionKind | 'username') => {
    const current = live.current; if (current.status !== 'authenticated' || forbidden.current || verificationReads.current.has(key)) return;
    const controller = new AbortController(); verificationReads.current.set(key, controller);
    setChecking(previous => ({ ...previous, [key]: true }));
    const target: AdminAccount = { adminId: -1, username: attempt.username, email: null, rol: 'Admin', isActive: true };
    let result: AdminAccount | null = null; let absent = false; let message = 'No se pudo comprobar el estado. El resultado sigue sin confirmar';
    try { result = await api.getAccount(target, current.generation, controller.signal); }
    catch (error) { absent = error instanceof ApiError && error.kind === 'notFound'; }
    if (verificationReads.current.get(key) === controller) verificationReads.current.delete(key);
    if (!mounted.current || forbidden.current || controller.signal.aborted || live.current !== current) return;
    if (result || absent) {
      if (action === 'create' || action === 'username') message = result ? 'Existe una cuenta con ese usuario' : action === 'username' ? 'No existe una cuenta con ese usuario. Revisá también el email.' : 'No figura creada en este momento';
      if (action === 'delete') message = absent ? 'La cuenta figura eliminada' : 'La cuenta todavía figura';
      if (action === 'edit') message = result && (attempt.email === undefined || result.email === attempt.email) && (attempt.is_active === undefined || result.isActive === attempt.is_active) ? 'Los cambios figuran aplicados' : 'Los cambios no figuran aplicados en este momento';
      message += `. ${verificationWarning}`;
    }
    setVerify(previous => ({ ...previous, [key]: message })); setChecking(previous => ({ ...previous, [key]: false }));
  };
  return { list, ops, idle, reload, detail, cancelDetail, mutate, check, verify, checking };
}
