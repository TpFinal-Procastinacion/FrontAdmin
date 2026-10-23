import { formatCount } from '../../../analytics/demographics/formatters';
import { formatPercentWithCount } from '../../../analytics/demographics/percent';
import type { DistRow } from '../../../analytics/demographics/types';
import styles from './GenderTable.module.css';

/** Tabla accesible con los mismos valores que `GenderBars` (caption con métrica, unidad y denominador). */
export function GenderTable({ rows }: { rows: readonly DistRow[] }) {
  return <div className={styles.scroll} tabIndex={rows.length > 6 ? 0 : -1} aria-label={rows.length > 6 ? 'Tabla de género, desplazable' : undefined}>
    <table className={styles.table}>
      <caption>Género — usuarios sincronizados, incluidos quienes no informaron</caption>
      <thead><tr><th scope="col">Género</th><th scope="col">Cantidad (usuarios)</th><th scope="col">% del total</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.sourceIndex}>
        <th scope="row">{row.label}</th>
        <td>{formatCount(row.count)}</td>
        <td>{formatPercentWithCount(row.count, row.percentage, 'twoDecimals')}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
