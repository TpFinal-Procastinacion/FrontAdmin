import { formatCount } from '../../../analytics/demographics/formatters';
import { genderChartRows } from '../../../analytics/demographics/formatters';
import { demoCopy } from '../../../analytics/demographics/copy';
import type { DistRow } from '../../../analytics/demographics/types';
import { DataTable } from '../DataTable';

/** Tabla accesible con los mismos valores que la torta de género (caption con métrica, unidad y denominador). */
export function GenderTable({ rows }: { rows: readonly DistRow[] }) {
  const displayedRows = genderChartRows(rows).map((row) => ({ ...row, valueText: formatCount(row.value) }));
  return <DataTable rows={displayedRows} caption={demoCopy.genderCaption} labelHeader={demoCopy.genderTitle}
    valueHeader={demoCopy.countColumn} secondaryHeader={demoCopy.percentColumn} />;
}
