import type { AppItem } from '../../analytics/types';
import { formatMinutes } from '../../analytics/formatters';
import styles from './HorizontalBarChart.module.css';

export function HorizontalBarChart({ items }: { items: readonly AppItem[] }) {
  const maximum = Math.max(0, ...items.map((item) => item.avgMinutes));
  // La tabla contigua ofrece los mismos nombres y valores al lector de pantalla.
  return <ol className={styles.chart} aria-hidden="true">
    {items.map((item) => <li className={styles.row} key={item.sourceIndex}>
      <div className={styles.label}><span>{item.label}</span><strong>{formatMinutes(item.avgMinutes)} min</strong></div>
      <div className={styles.track}><div className={styles.bar} style={{ width: `${maximum === 0 ? 0 : item.avgMinutes / maximum * 100}%` }} /></div>
    </li>)}
  </ol>;
}
