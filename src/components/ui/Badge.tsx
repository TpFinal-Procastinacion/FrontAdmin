import type { ReactNode } from 'react';
import styles from './Badge.module.css';
export function Badge({ children, muted = false }: { children: ReactNode; muted?: boolean }) { return <span className={`${styles.badge} ${muted ? styles.muted : ''}`}>{children}</span>; }
