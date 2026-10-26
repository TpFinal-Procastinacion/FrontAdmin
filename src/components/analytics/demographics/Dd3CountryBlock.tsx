import type { DemoBlockView, DistRow } from '../../../analytics/demographics/types';
import { demoCopy, noUsersInCountry } from '../../../analytics/demographics/copy';
import { countryOptions } from '../../../analytics/demographics/filters';
import { labelForCountry } from '../../../analytics/demographics/labels';
import { formatCount, formatUsers } from '../../../analytics/demographics/formatters';
import { demoPercentRules, formatPercentWithCount } from '../../../analytics/demographics/percent';
import { DataTable } from '../DataTable';
import { DistributionPie } from './DistributionPie';
import { DemoBlock } from './DemoBlock';
import { DemoBlockState } from './BlockState';
import { CountrySelect } from './CountrySelect';

/** Recursos global y filtrado independientes: un error no descarta el otro. */
export function Dd3CountryBlock({ view, retry, country = null, countryView = null, onCountryChange, retryCountry = retry }: {
  view: DemoBlockView; retry: () => void; country?: string | null; countryView?: DemoBlockView | null;
  onCountryChange?: (value: string | null) => void; retryCountry?: () => void;
}) {
  const global = view.kind === 'ready' && view.result.metric === 'DD3' && view.result.view === 'global' ? view.result : null;
  const selected = countryView?.kind === 'ready' && countryView.result.metric === 'DD3' && countryView.result.view === 'selected'
    && countryView.result.country === country ? countryView.result : null;
  const rows: readonly DistRow[] = country === null ? global?.rows ?? [] : selected?.found
    ? [{ sourceIndex: 0, raw: selected.country, label: labelForCountry(selected.country), count: selected.count, percentage: selected.percentage }] : [];
  const chartRows = rows.map((row) => ({ sourceIndex: row.sourceIndex, label: row.label, value: row.count,
    valueText: formatUsers(row.count), secondaryText: formatPercentWithCount(row.count, row.percentage, demoPercentRules.country.rule) }));
  const options = countryOptions(global?.rows ?? [], country);
  return <DemoBlock title={demoCopy.countryTitle} view={view} retry={retry}>
    {view.kind !== 'unavailable' && <>
      {global && global.rows.length > 0 && <DistributionPie rows={global.rows} title="Top 5 de países" ranking />}
      <CountrySelect country={country} options={options} onChange={(value) => onCountryChange?.(value)} />
      <p className="analytics-note">{demoCopy.countryDenominator}</p>
      {country !== null && <div aria-label={`Consulta de ${country}`} aria-busy={countryView?.kind === 'loading' || undefined}>
        <DemoBlockState view={countryView ?? { kind: 'loading' }} retry={retryCountry} />
        {selected && !selected.found && <p role="status">{noUsersInCountry(selected.country)}</p>}
        {selected?.found && <p><strong>{selected.country}: {formatUsers(selected.count)}</strong> — {formatPercentWithCount(selected.count, selected.percentage, demoPercentRules.country.rule)} del total de usuarios de la app</p>}
      </div>}
      {rows.length > 0 && <>
        <details className="analytics-details"><summary>{country === null ? 'Ver todos los países' : 'Ver datos del país seleccionado'}</summary>
        <DataTable rows={chartRows.map((row) => ({ ...row, valueText: formatCount(row.value) }))}
          caption={country === null ? demoCopy.countryCaption : `${country} — ${demoCopy.countryCaption}`}
          labelHeader={demoCopy.countryLabel} valueHeader={demoCopy.countColumn} secondaryHeader={demoCopy.percentColumn} /></details>
      </>}
      {global?.rows.some(({ raw }) => raw === 'sin dato') && <p>{demoCopy.missingCountryNote}</p>}
    </>}
  </DemoBlock>;
}
