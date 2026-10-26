import type { ReactNode } from 'react';
import { PageHeader } from './PageHeader';
import styles from './StatePage.module.css';
export function StatePage({ title, description, actions }: { title: string; description: ReactNode; actions?: ReactNode }) {
  return <section className={styles.page}><PageHeader title={title} /><div className={styles.description}>{description}</div>{actions && <div className={styles.actions}>{actions}</div>}</section>;
}
