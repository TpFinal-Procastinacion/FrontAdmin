import { useRef } from 'react';
import { useSession } from '../session/useSession';
import { useProfileLoad, type ProfileCoordinator } from '../profile/useProfileLoad';
import { useEmailForm } from '../profile/useEmailForm';
import { usePasswordForm } from '../profile/usePasswordForm';
import { profileCopy as copy } from '../profile/copy';
import { ProfileSummary } from '../profile/components/ProfileSummary';
import { EmailForm } from '../profile/components/EmailForm';
import { PasswordForm } from '../profile/components/PasswordForm';
import { Alert } from '../components/form/Alert';
import { Button } from '../components/form/Button';
import styles from './ProfilePage.module.css';
import { PageHeader } from '../components/ui/PageHeader';

function ProfileScreen() {
  const { profile } = useSession();
  const coordinator = useRef<ProfileCoordinator>({ epoch: 0, emailBusy: false });
  const load = useProfileLoad(coordinator);
  const email = useEmailForm(coordinator, load.reload);
  const password = usePasswordForm();
  const initial = load.state.kind !== 'ready' && load.state.initial;
  const error = load.state.kind === 'error' ? load.state.error === 'network' ? copy.loadNetwork : copy.loadServer : null;
  return <section className={styles.page}>
    <PageHeader title={copy.title} actions={!initial && profile && <Button variant="secondary" type="button" disabled={email.operation.kind === 'submitting' || load.state.kind === 'loading'} onClick={() => { void load.reload(); }}>{copy.refresh}</Button>} />
    {load.state.kind === 'loading' && <p role="status">{copy.loading}</p>}
    {error && <><Alert kind="error">{error}</Alert><Button type="button" disabled={email.operation.kind === 'submitting'} onClick={() => { void load.reload(initial); }}>{copy.retry}</Button></>}
    {!initial && profile && <>
      <ProfileSummary profile={profile} />
      <div className={styles.forms}><EmailForm form={email} /><PasswordForm form={password} /></div>
    </>}
  </section>;
}
export function ProfilePage() {
  const { snapshot } = useSession();
  return snapshot.status === 'authenticated' ? <ProfileScreen key={`${snapshot.generation}:${snapshot.adminId}`} /> : null;
}
