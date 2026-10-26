import type { DemoBlockErrorKind, DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { QueryTimestamp } from '../QueryTimestamp';
import { Alert } from '../../form/Alert';
import { Button } from '../../form/Button';

const messages: Record<DemoBlockErrorKind, string> = {
  network: demoCopy.network,
  server: demoCopy.server,
  forbidden: demoCopy.forbidden,
  client: demoCopy.client,
};

/**
 * Estado común de un bloque DD1–DD4 (FR-039: sin nombres de campos, SQL, ETL
 * ni códigos). `emptyText` permite un mensaje propio por bloque para el caso
 * `empty` (distribución sin usuarios).
 */
export function DemoBlockState({ view, retry, emptyText }: { view: DemoBlockView; retry: () => void; emptyText?: string }) {
  if (view.kind === 'unavailable') return <Alert kind="locked">{view.message}</Alert>;
  if (view.kind === 'loading') return <Alert>{demoCopy.loading}</Alert>;
  if (view.kind === 'invalidResponse') return <Alert kind="error" action={<Button variant="secondary" type="button" onClick={retry}>{demoCopy.retry}</Button>}>{demoCopy.invalidResponse}</Alert>;
  if (view.kind === 'error') return <Alert kind="error" action={<Button variant="secondary" type="button" onClick={retry}>{demoCopy.retry}</Button>}>{messages[view.error]}</Alert>;
  if (view.kind === 'ready' || view.kind === 'empty') {
    return <>
      {view.kind === 'empty' && <Alert kind="neutral">{emptyText ?? demoCopy.empty}</Alert>}
      {view.stale && <Alert kind="warning">{view.stale.reason === 'network' ? `${demoCopy.network}. ` : ''}{demoCopy.stale}</Alert>}
      <QueryTimestamp consultedAt={view.consultedAt} />
      {view.stale && <Button variant="secondary" type="button" onClick={retry}>{demoCopy.retry}</Button>}
    </>;
  }
  return null;
}
