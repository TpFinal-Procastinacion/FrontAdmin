import type { DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DemoBlock } from './DemoBlock';
import { GenderBars } from './GenderBars';
import { GenderTable } from './GenderTable';

/** DD2 — distribución por género: barras + tabla, denominador = todos los usuarios sincronizados. */
export function Dd2GenderBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD2' ? view.result : null;
  return <DemoBlock title={demoCopy.genderTitle} view={view} retry={retry} emptyText={demoCopy.empty}>
    {result && result.rows.length > 0 && <>
      <p>{demoCopy.genderDenominator}</p>
      <GenderBars rows={result.rows} />
      <GenderTable rows={result.rows} />
    </>}
  </DemoBlock>;
}
