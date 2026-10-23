import { formatCount } from '../../../analytics/tasks-competencies/formatters';
import type { StatusRow } from '../../../analytics/tasks-competencies/types';
import styles from './Tc3Bars.module.css';

/** Barras decorativas de TC3; `Tc3Table` da la alternativa textual equivalente (FR-041). */
export function Tc3Bars({ rows }: { rows: readonly StatusRow[] }) {
  const maximum = Math.max(0, ...rows.map((row) => row.count));
  return <ol className={styles.chart} aria-hidden="true">
    {rows.map((row) => <li className={styles.row} key={row.sourceIndex}>
      <div className={styles.label}><span>{row.label}</span><strong>{formatCount(row.count)} tareas</strong></div>
      <div className={styles.track}><div className={styles.bar} style={{ width: `${maximum === 0 ? 0 : (row.count / maximum) * 100}%` }} /></div>
    </li>)}
  </ol>;
}
