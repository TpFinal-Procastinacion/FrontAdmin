import type { AppItem } from '../../analytics/types';
import { formatMinutes } from '../../analytics/formatters';
import styles from './HorizontalBarChart.module.css';

export interface ChartRow {
  sourceIndex: number;
  label: string;
  value: number;
  valueText: string;
  secondaryText?: string;
}

export type ChartRowsProps = { items: readonly AppItem[]; rows?: never } | { rows: readonly ChartRow[]; items?: never };

export function HorizontalBarChart({ items, rows }: ChartRowsProps) {
  const displayedRows = rows ?? items.map((item) => ({ sourceIndex: item.sourceIndex, label: item.label, value: item.avgMinutes, valueText: `${formatMinutes(item.avgMinutes)} min`, secondaryText: undefined }));
  const maximum = Math.max(0, ...displayedRows.map((row) => row.value));
  // La tabla contigua ofrece los mismos nombres y valores al lector de pantalla.
  return <ol className={styles.chart} aria-hidden="true">
    {displayedRows.map((row) => <li className={styles.row} key={row.sourceIndex}>
      <div className={styles.label}><span>{row.label}</span><strong>{row.valueText}{row.secondaryText !== undefined && ` — ${row.secondaryText}`}</strong></div>
      <div className={styles.track}><div className={styles.bar} style={{ width: `${maximum === 0 ? 0 : row.value / maximum * 100}%` }} /></div>
    </li>)}
  </ol>;
}
