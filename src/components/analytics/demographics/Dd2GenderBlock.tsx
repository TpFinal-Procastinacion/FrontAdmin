import type { DemoBlockView } from '../../../analytics/demographics/types';
import { DemoBlock } from './DemoBlock';
import { GenderBars } from './GenderBars';
import { GenderTable } from './GenderTable';

/** DD2 — distribución por género: barras + tabla, denominador = todos los usuarios sincronizados. */
export function Dd2GenderBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD2' ? view.result : null;
  return <DemoBlock title="Género" view={view} retry={retry} emptyText="Todavía no hay usuarios sincronizados">
    {result && result.rows.length > 0 && <>
      <GenderBars rows={result.rows} />
      <GenderTable rows={result.rows} />
    </>}
  </DemoBlock>;
}
