import { formatCount } from '../../../analytics/tasks-competencies/formatters';
import type { StatusRow, TaskStatusFilter } from '../../../analytics/tasks-competencies/types';
import styles from './Tc3Table.module.css';

const FILTER_LABEL: Record<TaskStatusFilter, string> = {
  all: 'Todos los estados',
  completed: 'Completadas',
  'not-completed': 'No completadas',
};

/** Tabla accesible con los mismos valores que `Tc3Bars` (caption con métrica, unidad y filtro). */
export function Tc3Table({ rows, filter }: { rows: readonly StatusRow[]; filter: TaskStatusFilter }) {
  return <div className={styles.scroll} tabIndex={rows.length > 6 ? 0 : -1} aria-label={rows.length > 6 ? 'Tabla de tareas por estado, desplazable' : undefined}>
    <table className={styles.table}>
      <caption>Tareas por estado — tareas — {FILTER_LABEL[filter]}</caption>
      <thead><tr><th scope="col">Estado</th><th scope="col">Cantidad (tareas)</th></tr></thead>
      <tbody>{rows.map((row) => <tr key={row.sourceIndex}>
        <th scope="row">{row.label || 'Estado sin nombre'}</th>
        <td>{formatCount(row.count)}</td>
      </tr>)}</tbody>
    </table>
  </div>;
}
