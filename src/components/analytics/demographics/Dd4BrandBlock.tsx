import type { DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DemoBlock } from './DemoBlock';
import { DistributionPie } from './DistributionPie';
import { DataTable } from '../DataTable';

export function Dd4BrandBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD4' ? view.result : null;
  return <DemoBlock title={demoCopy.brandTitle} view={view} retry={retry} emptyText={demoCopy.empty}>
    {result && result.rows.length > 0 && <>
      <DistributionPie rows={result.rows} title="Distribución por marca" note="Porcentajes sobre todos los usuarios sincronizados, incluidos quienes no informaron la marca." />
      <details className="analytics-details"><summary>Ver datos de marcas</summary>
        <DataTable rows={result.rows.map((row) => ({ sourceIndex: row.sourceIndex, label: row.label, value: row.count, valueText: row.count.toLocaleString('es-AR'), secondaryText: `${row.percentage.toLocaleString('es-AR')} %` }))}
          caption="Marcas de dispositivo: usuarios y porcentaje sobre el total" labelHeader="Marca" valueHeader="Usuarios" secondaryHeader="Porcentaje" />
      </details>
    </>}
  </DemoBlock>;
}
