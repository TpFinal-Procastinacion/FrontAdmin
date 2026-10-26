import { genderChartRows } from '../../../analytics/demographics/formatters';
import type { DistRow } from '../../../analytics/demographics/types';
import { HorizontalBarChart } from '../HorizontalBarChart';

/** Barras decorativas de DD2; `GenderTable` da la alternativa textual equivalente (FR-041). */
export function GenderBars({ rows }: { rows: readonly DistRow[] }) {
  return <HorizontalBarChart rows={genderChartRows(rows)} />;
}
