import type { TcBlockErrorKind, TcBlockView } from '../../../analytics/tasks-competencies/types';
import { formatConsultedAt } from '../../../analytics/tasks-competencies/formatters';
import styles from './BlockState.module.css';
import { Alert } from '../../form/Alert';
import { Button } from '../../form/Button';

const messages: Record<TcBlockErrorKind, string> = {
  network: 'No se pudo conectar',
  server: 'El servidor tuvo un problema. Intentá de nuevo más tarde',
  forbidden: 'No tenés permiso para esta acción',
  validation: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  badRequest: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo',
  conflict: 'No se pudo consultar esta información. Intentá de nuevo',
  invalidResponse: 'No se pudo interpretar la respuesta',
  notFound: 'No se pudo encontrar esta información',
};

/** Estado común de un bloque TC1–TC6 (FR-042: sin nombres de campos, SQL, ETL ni códigos). */
export function TcBlockState({ view, retry }: { view: TcBlockView; retry: () => void }) {
  if (view.kind === 'unavailable') return <Alert kind="locked">{view.message}</Alert>;
  if (view.kind === 'loading') return <Alert>Consultando…</Alert>;
  if (view.kind === 'empty') return <Alert kind="neutral">Todavía no hay tareas registradas</Alert>;
  if (view.kind === 'invalidResponse') return <Alert kind="error" action={<Button variant="secondary" type="button" onClick={retry}>Reintentar</Button>}>No se pudo interpretar la respuesta</Alert>;
  if (view.kind === 'error') return <Alert kind="error" action={<Button variant="secondary" type="button" onClick={retry}>Reintentar</Button>}>{messages[view.error]}</Alert>;
  if (view.kind === 'ready') {
    return <>
      {view.stale && <Alert kind="warning">{view.stale.reason === 'network' ? 'No se pudo conectar. ' : ''}Los datos pueden estar desactualizados</Alert>}
      <p className={styles.timestamp}>Última consulta: {formatConsultedAt(view.consultedAt)}</p>
      {view.stale && <Button variant="secondary" type="button" onClick={retry}>Reintentar</Button>}
    </>;
  }
  return null;
}
