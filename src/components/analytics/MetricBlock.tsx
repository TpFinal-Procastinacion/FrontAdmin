import { useId, type ReactNode } from 'react';
import type { BlockView } from '../../analytics/types';
import { BlockState } from './BlockState';
import { QueryTimestamp } from './QueryTimestamp';
import styles from './MetricBlock.module.css';

export function MetricBlock({ title, help, view, filter, children, retry }: {
  title: string; help?: string; view: BlockView; filter?: ReactNode; children?: ReactNode; retry: () => void;
}) {
  const id = useId();
  const result = view.status === 'ready' || view.status === 'stale' ? view.result
    : view.status === 'invalidFilter' || view.status === 'pendingFilter' ? view.retainedPrevious : null;
  return <section className={styles.block} aria-labelledby={`${id}-title`} aria-describedby={help ? `${id}-help` : undefined}>
    <h3 id={`${id}-title`}>{title}</h3>
    {help && <p id={`${id}-help`} className={styles.help}>{help}</p>}
    {filter}
    <BlockState view={view} retry={retry} />
    {children}
    {result && <QueryTimestamp consultedAt={result.consultedAt} />}
  </section>;
}
