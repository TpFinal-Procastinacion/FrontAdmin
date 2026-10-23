import type { TcBlockErrorKind, TcBlockView } from '../../../analytics/tasks-competencies/types';
import { formatConsultedAt } from '../../../analytics/tasks-competencies/formatters';
import styles from './BlockState.module.css';

const messages: Record<TcBlockErrorKind, string> = {
  network: 'No se pudo conectar',
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  forbidden: 'No tenés permiso para esta acción',
  validation: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  invalidResponse: 'No se pudo interpretar la respuesta',
  notFound: 'No se pudo encontrar esta información',
};

/** Estado común de un bloque TC1–TC6 (FR-042: sin nombres de campos, SQL, ETL ni códigos). */
export function TcBlockState({ view, retry }: { view: TcBlockView; retry: () => void }) {
  if (view.kind === 'unavailable') return <p className={styles.unavailable}>{view.message}</p>;
  if (view.kind === 'loading') return <p role="status">Consultando…</p>;
  if (view.kind === 'empty') return <p role="status">Todavía no hay tareas registradas</p>;
  if (view.kind === 'invalidResponse') return <div className={styles.notice}>
    <p role="alert">No se pudo interpretar la respuesta</p>
    <button type="button" onClick={retry}>Reintentar</button>
  </div>;
  if (view.kind === 'error') return <div className={styles.notice}>
    <p role="alert">{messages[view.error]}</p>
    <button type="button" onClick={retry}>Reintentar</button>
  </div>;
  if (view.kind === 'ready') {
    return <>
      {view.stale && <p role="alert">{view.stale.reason === 'network' ? 'No se pudo conectar. ' : ''}Los datos pueden estar desactualizados</p>}
      <p className={styles.timestamp}>Última consulta: {formatConsultedAt(view.consultedAt)}</p>
      {view.stale && <button type="button" onClick={retry}>Reintentar</button>}
    </>;
  }
  return null;
}
