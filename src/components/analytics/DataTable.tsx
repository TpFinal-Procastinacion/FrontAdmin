import type { ChartRowsProps } from './HorizontalBarChart';
import { formatMinutes } from '../../analytics/formatters';
import styles from './DataTable.module.css';
import { ScrollRegion } from '../ui/ScrollRegion';

type DataTableProps = ChartRowsProps & { caption?: string; labelHeader?: string; valueHeader?: string; secondaryHeader?: string };

export function DataTable({ items, rows, caption = 'Top 5 de apps — min por día de uso — Todo el historial', labelHeader = 'App', valueHeader = 'Promedio (min por día de uso)', secondaryHeader }: DataTableProps) {
  const displayedRows = rows ?? items.map((item) => ({ sourceIndex: item.sourceIndex, label: item.label, value: item.avgMinutes, valueText: formatMinutes(item.avgMinutes), secondaryText: undefined }));
  return <ScrollRegion label={caption}><table className={styles.table}>
    <caption>{caption}</caption>
    <thead><tr><th scope="col">{labelHeader}</th><th scope="col">{valueHeader}</th>{secondaryHeader && <th scope="col">{secondaryHeader}</th>}</tr></thead>
    <tbody>{displayedRows.map((row) => <tr key={row.sourceIndex}>
      <th scope="row">{row.label}</th><td>{row.valueText}</td>{secondaryHeader && <td>{row.secondaryText}</td>}
    </tr>)}</tbody>
  </table></ScrollRegion>;
}
