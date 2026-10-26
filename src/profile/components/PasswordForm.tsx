import { useRef } from 'react';
import { PasswordField } from '../../components/form/PasswordField';
import { Button } from '../../components/form/Button';
import { profileCopy as copy } from '../copy';
import type { usePasswordForm } from '../usePasswordForm';
import { OperationNotice } from './OperationNotice';
import styles from './PasswordForm.module.css';
export function PasswordForm({ form }: { form: ReturnType<typeof usePasswordForm> }) {
  const current = useRef<HTMLInputElement>(null); const next = useRef<HTMLInputElement>(null); const confirm = useRef<HTMLInputElement>(null);
  const refs = { currentPassword: current, newPassword: next, confirm };
  const busy = form.operation.kind === 'submitting';
  return <form className={styles.form} aria-label={copy.passwordForm} noValidate onSubmit={(event) => { event.preventDefault(); void form.submit().then((field) => { if (field && field !== 'email') refs[field].current?.focus(); }); }}>
    <fieldset><legend><h2>{copy.passwordLegend}</h2></legend>
      {(['currentPassword', 'newPassword', 'confirm'] as const).map((field) => <PasswordField key={field} ref={refs[field]} label={copy[field]} hint={field === 'newPassword' ? 'Usá entre 8 y 128 caracteres y una contraseña distinta de la actual' : field === 'confirm' ? 'Repetí exactamente la contraseña nueva' : undefined} name={field} autoComplete={field === 'currentPassword' ? 'current-password' : 'new-password'} value={form.values[field]} disabled={busy} onChange={(event) => form.edit(field, event.target.value)} error={form.operation.kind === 'fieldError' && form.operation.field === field ? form.operation.code : null} />)}
      <Button type="submit" busy={busy}>{busy ? copy.changingPassword : copy.changePassword}</Button>
      {busy && <p role="status">{copy.changingPassword}</p>}
      <OperationNotice state={form.operation} password />
    </fieldset>
  </form>;
}
