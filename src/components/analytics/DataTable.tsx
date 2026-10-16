import type { AppItem } from '../../analytics/types';
import { formatMinutes } from '../../analytics/formatters';
import styles from './DataTable.module.css';

export function DataTable({ items }: { items: readonly AppItem[] }) {
  return <table className={styles.table}>
    <caption>Top 5 de apps — min por día de uso — Todo el historial</caption>
    <thead><tr><th scope="col">App</th><th scope="col">Promedio (min por día de uso)</th></tr></thead>
    <tbody>{items.map((item) => <tr key={item.sourceIndex}>
      <th scope="row">{item.label}</th><td>{formatMinutes(item.avgMinutes)}</td>
    </tr>)}</tbody>
  </table>;
}
