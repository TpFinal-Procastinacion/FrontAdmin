import type { DemoDashboardState } from '../../../analytics/demographics/types';
import type { DemoStore } from '../../../analytics/demographics/store';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DataFreshnessNotice } from '../DataFreshnessNotice';
import { Dd1AverageAgeBlock } from './Dd1AverageAgeBlock';
import { Dd2GenderBlock } from './Dd2GenderBlock';
import { Dd3CountryBlock } from './Dd3CountryBlock';
import { Dd4BrandBlock } from './Dd4BrandBlock';
import styles from './DemographicsSection.module.css';

/**
 * Sección "Demografía y dispositivos" (FR-001 a FR-004): convive con
 * "Actividad y uso" (002) y "Tareas y competencias" (003) dentro del mismo
 * dashboard, compartiendo un único botón "Actualizar" (lo controla
 * `DashboardPage`, que crea el store vía `useDemographics` y dispara la
 * carga inicial). DD4 conserva el aviso de disponibilidad pendiente.
 */
export function DemographicsSection({ state, store }: { state: DemoDashboardState; store: DemoStore }) {
  return <section aria-labelledby="demografia-title" className={styles.section}>
    <h2 id="demografia-title">{demoCopy.section}</h2>
    <DataFreshnessNotice />
    <p>{demoCopy.population}</p>
    <div className={styles.grid}>
      <Dd1AverageAgeBlock view={state.blocks.DD1.view} retry={() => { void store.retry('DD1'); }} />
      <Dd2GenderBlock view={state.blocks.DD2.view} retry={() => { void store.retry('DD2'); }} />
      <Dd3CountryBlock view={state.blocks.DD3.view} country={state.filters.country} countryView={state.countryView}
        onCountryChange={(value) => { void store.applyCountry(value); }}
        retry={() => { void store.refreshResource({ r: 'country-global' }); }}
        retryCountry={() => { if (state.filters.country !== null) void store.refreshResource({ r: 'country-filtered', country: state.filters.country }); }} />
      <Dd4BrandBlock view={state.blocks.DD4.view} retry={() => { void store.retry('DD4'); }} />
    </div>
  </section>;
}
