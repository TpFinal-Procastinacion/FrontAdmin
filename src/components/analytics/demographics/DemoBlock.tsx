import { useId, type ReactNode } from 'react';
import type { DemoBlockView } from '../../../analytics/demographics/types';
import { DemoBlockState } from './BlockState';
import styles from './DemoBlock.module.css';

/** Envoltorio común de un bloque DD1–DD4: título, región accesible y estado. */
export function DemoBlock({ title, view, retry, emptyText, children }: {
  title: string; view: DemoBlockView; retry: () => void; emptyText?: string; children?: ReactNode;
}) {
  const id = useId();
  return <section className={styles.block} aria-busy={view.kind === 'loading' || undefined} aria-labelledby={`${id}-title`}>
    <h3 id={`${id}-title`}>{title}</h3>
    <DemoBlockState view={view} retry={retry} emptyText={emptyText} />
    {children}
  </section>;
}
