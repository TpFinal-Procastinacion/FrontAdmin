import { useId, type ReactNode } from 'react';
import type { TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TcBlockState } from './BlockState';
import styles from './TcBlock.module.css';

/** Envoltorio común de un bloque TC1–TC6: título, región accesible y estado. */
export function TcBlock({ title, view, retry, children }: {
  title: string; view: TcBlockView; retry: () => void; children?: ReactNode;
}) {
  const id = useId();
  return <section className={styles.block} aria-busy={view.kind === 'loading' || undefined} aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}>{title}</h3>
    <TcBlockState view={view} retry={retry} />
    {children}
  </section>;
}
