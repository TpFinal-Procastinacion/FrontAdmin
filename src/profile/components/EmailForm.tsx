import { useRef } from 'react';
import { TextField } from '../../components/form/TextField';
import { Button } from '../../components/form/Button';
import { Alert } from '../../components/form/Alert';
import { profileCopy as copy } from '../copy';
import type { useEmailForm } from '../useEmailForm';
import { OperationNotice } from './OperationNotice';
import styles from './EmailForm.module.css';
export function EmailForm({ form }: { form: ReturnType<typeof useEmailForm> }) {
  const input = useRef<HTMLInputElement>(null);
  const busy = form.operation.kind === 'submitting';
  return <form className={styles.form} aria-label={copy.emailForm} noValidate onSubmit={(event) => { event.preventDefault(); void form.submit().then((invalid) => { if (invalid) input.current?.focus(); }); }}>
    <fieldset><legend><h2>{copy.emailLegend}</h2></legend>
      <TextField ref={input} label={copy.emailLabel} name="email" type="email" autoComplete="email" value={form.value} disabled={busy} onChange={(event) => form.edit(event.target.value)} onBlur={form.validateBlur} error={form.operation.kind === 'fieldError' ? form.operation.code : null} />
      {form.noEmail && <p>{copy.noEmail}</p>}
      {form.dirty && <p>{copy.dirty}</p>}
      <Button type="submit" busy={busy} disabled={!form.dirty}>{busy ? copy.savingEmail : copy.saveEmail}</Button>
      {busy && <p role="status">{copy.savingEmail}</p>}
      <OperationNotice state={form.operation} />
      {form.operation.kind === 'uncertain' && <Button variant="secondary" type="button" disabled={busy || form.verification === 'checking'} onClick={() => { void form.verify(); }}>{form.verification === 'checking' ? copy.checking : copy.verify}</Button>}
      {form.verification === 'appliedConfirmed' && <Alert>{copy.applied}</Alert>}
      {form.verification === 'notApplied' && <Alert>{copy.notApplied}</Alert>}
    </fieldset>
  </form>;
}
