import type { DemoDashboardState } from '../../../analytics/demographics/types';
import type { DemoStore } from '../../../analytics/demographics/store';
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
 * carga inicial). Hoy DD1 y DD2 están habilitados; DD3 y DD4 muestran
 * "No disponible por ahora" sin emitir ninguna solicitud.
 */
export function DemographicsSection({ state, store }: { state: DemoDashboardState; store: DemoStore }) {
  return <section aria-labelledby="demografia-title" className={styles.section}>
    <h2 id="demografia-title">Demografía y dispositivos</h2>
    <p>Usuarios sincronizados.</p>
    <div className={styles.grid}>
      <Dd1AverageAgeBlock view={state.blocks.DD1.view} retry={() => { void store.retry('DD1'); }} />
      <Dd2GenderBlock view={state.blocks.DD2.view} retry={() => { void store.retry('DD2'); }} />
      <Dd3CountryBlock view={state.blocks.DD3.view} retry={() => { void store.retry('DD3'); }} />
      <Dd4BrandBlock view={state.blocks.DD4.view} retry={() => { void store.retry('DD4'); }} />
    </div>
  </section>;
}
