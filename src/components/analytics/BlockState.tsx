import type { BlockErrorKind, BlockView } from '../../analytics/types';
import { Alert } from '../form/Alert';
import { Button } from '../form/Button';

const messages: Record<BlockErrorKind, string> = {
  network: 'No se pudo conectar',
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  forbidden: 'No tenés permiso para esta acción',
  validation: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  badRequest: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  conflict: 'No se pudo consultar esta información. Intentá de nuevo',
  invalidResponse: 'No se pudo interpretar la respuesta',
  notFound: 'No se pudo encontrar esta información',
};
export function BlockState({ view, retry }: { view: BlockView; retry: () => void }) {
  if (view.status === 'unavailable') return <Alert kind="locked">{view.reason === 'P2'
    ? 'No disponible por ahora: el cálculo del promedio está en revisión'
    : 'No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona horaria'}</Alert>;
  if (view.status === 'loading' || view.status === 'idle') return <Alert kind="info">Consultando…</Alert>;
  if (view.status === 'error' || view.status === 'stale') return <Alert kind={view.status === 'stale' ? 'warning' : 'error'} action={<Button variant="secondary" type="button" onClick={retry}>Reintentar</Button>}>
    <p>{view.status === 'stale' ? 'No se pudo conectar. Los datos pueden estar desactualizados' : messages[view.errorKind]}</p>
    {view.status === 'stale' && view.result.outcome === 'empty' && <p>{view.result.payload.metricId === 'M5' ? 'No hay registros en este período' : 'Todavía no hay datos de uso de apps'}</p>}
    {view.status === 'stale' && view.result.outcome === 'noData' && <p>Sin datos para este rango</p>}
  </Alert>;
  if (view.status === 'invalidFilter') return <Alert kind="neutral" label={view.retainedPrevious ? 'Resultado anterior' : 'Filtro pendiente'}><p>Revisá el filtro para consultar. {view.retainedPrevious ? 'Resultado anterior:' : ''}</p></Alert>;
  if (view.status === 'pendingFilter') return <Alert kind="neutral" label={view.retainedPrevious ? 'Resultado anterior' : 'Filtro pendiente'}><p>Rango pendiente de consulta. {view.retainedPrevious ? 'Resultado anterior:' : ''}</p></Alert>;
  if (view.status === 'ready' && view.result.outcome === 'empty') return <Alert kind="neutral">{view.result.payload.metricId === 'M5' ? 'No hay registros en este período' : 'Todavía no hay datos de uso de apps'}</Alert>;
  if (view.status === 'ready' && view.result.outcome === 'noData') return <Alert kind="neutral">Sin datos para este rango</Alert>;
  if (view.status === 'ready' && view.result.payload.metricId === 'M4') return <p role="status" className="visually-hidden">Consulta completada</p>;
  return null;
}
