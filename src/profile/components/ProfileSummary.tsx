import type { AdminProfile } from '../types';
import { profileCopy as copy } from '../copy';
import styles from './ProfileSummary.module.css';
export function ProfileSummary({ profile }: { profile: AdminProfile }) {
  return <section aria-labelledby="profile-summary-title" className={styles.summary}>
    <h2 id="profile-summary-title">{copy.account}</h2>
    <dl><dt>{copy.username}</dt><dd>{profile.username}</dd><dt>{copy.role}</dt><dd>{profile.rol === 'SUPERADMIN' ? copy.superadminRole : copy.adminRole}</dd></dl>
    <p>{copy.readonly}</p>
  </section>;
}
