import type { DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DemoBlock } from './DemoBlock';
import { DistributionPie } from './DistributionPie';
import { GenderTable } from './GenderTable';

/** DD2 — distribución por género: torta + detalle, denominador = todos los usuarios sincronizados. */
export function Dd2GenderBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD2' ? view.result : null;
  return <DemoBlock title={demoCopy.genderTitle} view={view} retry={retry} emptyText={demoCopy.empty}>
    {result && result.rows.length > 0 && <>
      <DistributionPie rows={result.rows} title="Distribución de género" />
      <details className="analytics-details"><summary>Ver datos de género</summary><GenderTable rows={result.rows} /></details>
    </>}
  </DemoBlock>;
}
