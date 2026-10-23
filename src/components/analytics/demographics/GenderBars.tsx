import { formatCount } from '../../../analytics/demographics/formatters';
import { formatPercentWithCount } from '../../../analytics/demographics/percent';
import type { DistRow } from '../../../analytics/demographics/types';
import styles from './GenderBars.module.css';

/** Barras decorativas de DD2; `GenderTable` da la alternativa textual equivalente (FR-041). */
export function GenderBars({ rows }: { rows: readonly DistRow[] }) {
  const maximum = Math.max(0, ...rows.map((row) => row.count));
  return <ol className={styles.chart} aria-hidden="true">
    {rows.map((row) => <li className={styles.row} key={row.sourceIndex}>
      <div className={styles.label}>
        <span>{row.label}</span>
        <strong>{formatCount(row.count)} usuarios — {formatPercentWithCount(row.count, row.percentage, 'twoDecimals')}</strong>
      </div>
      <div className={styles.track}><div className={styles.bar} style={{ width: `${maximum === 0 ? 0 : (row.count / maximum) * 100}%` }} /></div>
    </li>)}
  </ol>;
}
