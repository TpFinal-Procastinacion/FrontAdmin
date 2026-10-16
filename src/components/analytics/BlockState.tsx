import type { BlockErrorKind, BlockView } from '../../analytics/types';
import styles from './BlockState.module.css';

const messages: Record<BlockErrorKind, string> = {
  network: 'No se pudo conectar',
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  forbidden: 'No tenés permiso para esta acción',
  validation: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  invalidResponse: 'No se pudo interpretar la respuesta',
  notFound: 'No se pudo encontrar esta información',
};
export function BlockState({ view, retry }: { view: BlockView; retry: () => void }) {
  if (view.status === 'unavailable') return <p className={styles.unavailable}>{view.reason === 'P2'
    ? 'No disponible por ahora: el cálculo del promedio está en revisión'
    : 'No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona horaria'}</p>;
  if (view.status === 'loading' || view.status === 'idle') return <p role="status">Consultando…</p>;
  if (view.status === 'error' || view.status === 'stale') return <div className={styles.notice}>
    <p role="alert">{view.status === 'stale' ? 'No se pudo conectar. Los datos pueden estar desactualizados' : messages[view.errorKind]}</p>
    {view.status === 'stale' && view.result.outcome === 'empty' && <p>Todavía no hay datos de uso de apps</p>}
    {view.status === 'stale' && view.result.outcome === 'noData' && <p>Sin datos para este rango</p>}
    <button type="button" onClick={retry}>Reintentar</button>
  </div>;
  if (view.status === 'invalidFilter') return <p role="status">Revisá el filtro para consultar. {view.retainedPrevious ? 'Resultado anterior:' : ''}</p>;
  if (view.status === 'pendingFilter') return <p role="status">Rango pendiente de consulta. {view.retainedPrevious ? 'Resultado anterior:' : ''}</p>;
  if (view.status === 'ready' && view.result.outcome === 'empty') return <p role="status">Todavía no hay datos de uso de apps</p>;
  if (view.status === 'ready' && view.result.outcome === 'noData') return <p role="status">Sin datos para este rango</p>;
  if (view.status === 'ready' && view.result.payload.metricId === 'M4') return <p role="status" className="visually-hidden">Consulta completada</p>;
  return null;
}
