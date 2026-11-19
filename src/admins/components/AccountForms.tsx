import { Button } from '../../components/form/Button';
import { useRef, useState, type FormEvent } from 'react';
import { TextField } from '../../components/form/TextField';
import { PasswordField } from '../../components/form/PasswordField';
import { Dialog } from '../../components/ui/Dialog';
import { normalize, validate } from '../../profile/email-policy';
import { validateNewPassword, confirmationMatches } from '../../profile/password-rules';
import { buildCreateBody, buildPatch, buildReset, validateUsername } from '../account-rules';
import { sessionWarning } from '../copy';
import type { AdminAccount, CreateBody, PatchEditBody, PatchResetBody } from '../types';
import styles from './Accounts.module.css';
function focusInvalid(form: HTMLFormElement) { queueMicrotask(() => form.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus()); }
type Submit<T> = (body: T) => Promise<boolean>;
export function CreateAccountForm({ pending, submit }: { pending: boolean; submit: Submit<CreateBody> }) {
  const [username, setUsername] = useState(''); const [email, setEmail] = useState('');
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Record<string, string | null>>({});
  const submitting = useRef(false);
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (pending || submitting.current) return;
    const next = { username: validateUsername(username), email: normalize(email) ? validate(normalize(email)) : null, password: validateNewPassword(password), confirm: confirmationMatches(password, confirm) ? null : 'Las contraseñas no coinciden' };
    setErrors(next); if (Object.values(next).some(Boolean)) { focusInvalid(event.currentTarget); return; }
    submitting.current = true;
    try { if (await submit(buildCreateBody({ username, email, password, confirm }))) { setUsername(''); setEmail(''); setPassword(''); setConfirm(''); } } finally { submitting.current = false; }
  };
  return <form className={styles.form} onSubmit={onSubmit} noValidate aria-label="Crear cuenta"><p className={styles.roleNote}>Rol: Admin</p><TextField label="Usuario" autoComplete="off" value={username} disabled={pending} error={errors.username} onChange={e => setUsername(e.target.value)} /><TextField label="Email (opcional)" type="email" autoComplete="off" value={email} disabled={pending} error={errors.email} onChange={e => setEmail(e.target.value)} /><PasswordField label="Contraseña nueva" hint="Usá entre 8 y 128 caracteres" autoComplete="new-password" value={password} disabled={pending} error={errors.password} onChange={e => setPassword(e.target.value)} /><PasswordField label="Confirmar contraseña nueva" hint="Repetí exactamente la contraseña nueva" autoComplete="new-password" value={confirm} disabled={pending} error={errors.confirm} onChange={e => setConfirm(e.target.value)} /><Button busy={pending} type="submit">{pending ? 'Creando…' : 'Crear cuenta'}</Button></form>;
}
export function EditAccountForm({ account, pending, submit }: { account: AdminAccount; pending: boolean; submit: Submit<PatchEditBody> }) {
  const [email, setEmail] = useState<string | null>(null); const [active, setActive] = useState<boolean | null>(null); const [error, setError] = useState<string | null>(null);
  const submitting = useRef(false);
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (pending || submitting.current) return;
    let body: PatchEditBody;
    try { body = buildPatch(account, { email, isActive: active }); } catch (caught) { setError(caught instanceof Error ? caught.message : 'Revisá el email'); focusInvalid(event.currentTarget); return; }
    if (!Object.keys(body).length) { setError('Sin cambios'); return; }
    setError(null); submitting.current = true;
    try { if (await submit(body)) { setEmail(null); setActive(null); } } finally { submitting.current = false; }
  };
  return <form className={styles.form} onSubmit={onSubmit} noValidate aria-label={`Editar ${account.username}`}><TextField label="Email" type="email" value={email ?? account.email ?? ''} disabled={pending} error={error} onChange={e => setEmail(e.target.value)} /><label className={styles.checkbox}><input type="checkbox" checked={active ?? account.isActive} disabled={pending} onChange={e => setActive(e.target.checked)} />Cuenta activa</label>{active === false && <p>{sessionWarning} La cuenta no podrá iniciar nuevas sesiones.</p>}<Button busy={pending} type="submit">{pending ? 'Guardando…' : 'Guardar cambios'}</Button></form>;
}
export function ResetPasswordDialog({ account, pending, submit, close, message }: { account: AdminAccount; pending: boolean; submit: Submit<PatchResetBody>; close: () => void; message?: string }) {
  const [password, setPassword] = useState(''); const [confirm, setConfirm] = useState(''); const [errors, setErrors] = useState<Record<string, string | null>>({}); const sending = useRef(false);
  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault(); if (pending || sending.current) return;
    const next = { password: validateNewPassword(password), confirm: confirmationMatches(password, confirm) ? null : 'Las contraseñas no coinciden' }; setErrors(next);
    if (Object.values(next).some(Boolean)) { focusInvalid(event.currentTarget); return; }
    sending.current = true;
    try { if (await submit(buildReset(password, confirm))) { setPassword(''); setConfirm(''); close(); } } finally { sending.current = false; }
  };
  return <Dialog title={`Restablecer contraseña de ${account.username}`} description={sessionWarning} pending={pending} onClose={close}><form onSubmit={onSubmit} noValidate><PasswordField label="Contraseña nueva" hint="Usá entre 8 y 128 caracteres" autoComplete="new-password" value={password} disabled={pending} error={errors.password} onChange={e => setPassword(e.target.value)} /><PasswordField label="Confirmar contraseña nueva" hint="Repetí exactamente la contraseña nueva" autoComplete="new-password" value={confirm} disabled={pending} error={errors.confirm} onChange={e => setConfirm(e.target.value)} />{message && <p role="status">{message}</p>}<Button busy={pending} type="submit">{pending ? 'Restableciendo…' : 'Restablecer contraseña'}</Button></form></Dialog>;
}
export function DeleteAccountDialog({ account, pending, confirm, close }: { account: AdminAccount; pending: boolean; confirm: () => void; close: () => void }) {
  const sent = useRef(false);
  const onConfirm = () => { if (pending || sent.current) return; sent.current = true; confirm(); };
  return <Dialog title={`Eliminar a ${account.username}`} description={`La eliminación es definitiva. ${sessionWarning}`} alert pending={pending} onClose={close}><Button variant="danger" type="button" busy={pending} onClick={onConfirm}>{pending ? 'Eliminando…' : 'Eliminar'}</Button></Dialog>;
}


