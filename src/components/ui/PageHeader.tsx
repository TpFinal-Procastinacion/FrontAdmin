import type { ReactNode } from 'react';
import styles from './PageHeader.module.css';
export function PageHeader({ title, description, actions, eyebrow }: { title: ReactNode; description?: ReactNode; actions?: ReactNode; eyebrow?: string }) {
  return <header className={styles.header}><div className={styles.text}>{eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}<h1>{title}</h1>{description && <div className={styles.description}>{description}</div>}</div>{actions && <div className={styles.actions}>{actions}</div>}</header>;
}
