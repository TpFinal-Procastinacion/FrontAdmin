import { useId, type ReactNode } from 'react';
import type { BlockView } from '../../analytics/types';
import { BlockState } from './BlockState';
import { QueryTimestamp } from './QueryTimestamp';
import styles from './MetricBlock.module.css';

export function MetricBlock({ title, help, view, filter, children, retry, wide = false, compact = false }: {
  title: string; help?: string; view: BlockView; filter?: ReactNode; children?: ReactNode; retry: () => void; wide?: boolean; compact?: boolean;
}) {
  const id = useId();
  const result = view.status === 'ready' || view.status === 'stale' ? view.result
    : view.status === 'invalidFilter' || view.status === 'pendingFilter' ? view.retainedPrevious : null;
  const retained = (view.status === 'invalidFilter' || view.status === 'pendingFilter') && view.retainedPrevious;
  return <section className={`${styles.block} ${compact ? styles.compact : ''} ${wide ? styles.wide : ''} ${retained ? styles.previous : ''}`} aria-busy={view.status === 'idle' || view.status === 'loading' || undefined} aria-labelledby={`${id}-title`} aria-describedby={help ? `${id}-help` : undefined}>
    <h3 id={`${id}-title`}>{title}</h3>
    {help && <p id={`${id}-help`} className={styles.help}>{help}</p>}
    {filter}
    <BlockState view={view} retry={retry} />
    {children}
    {result && <QueryTimestamp consultedAt={result.consultedAt} />}
  </section>;
}
