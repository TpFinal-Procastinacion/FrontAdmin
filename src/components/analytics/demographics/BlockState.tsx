import type { DemoBlockErrorKind, DemoBlockView } from '../../../analytics/demographics/types';
import { formatConsultedAt } from '../../../analytics/demographics/formatters';
import styles from './BlockState.module.css';

const messages: Record<DemoBlockErrorKind, string> = {
  network: 'No se pudo conectar',
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  forbidden: 'No tenés permiso para esta acción',
  client: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
};

/**
 * Estado común de un bloque DD1–DD4 (FR-039: sin nombres de campos, SQL, ETL
 * ni códigos). `emptyText` permite un mensaje propio por bloque para el caso
 * `empty` (distribución sin usuarios).
 */
export function DemoBlockState({ view, retry, emptyText }: { view: DemoBlockView; retry: () => void; emptyText?: string }) {
  if (view.kind === 'unavailable') return <p className={styles.unavailable}>{view.message}</p>;
  if (view.kind === 'loading') return <p role="status">Consultando…</p>;
  if (view.kind === 'empty') return <p role="status">{emptyText ?? 'Todavía no hay usuarios sincronizados'}</p>;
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
