import type { ReactNode } from 'react';
import styles from './ScrollRegion.module.css';
export function ScrollRegion({ label, children }: { label: string; children: ReactNode }) {
  return <div className={styles.region} role="region" aria-label={label} tabIndex={0}>{children}</div>;
}
