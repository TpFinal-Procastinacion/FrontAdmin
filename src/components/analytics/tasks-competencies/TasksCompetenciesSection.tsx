import type { TcDashboardState } from '../../../analytics/tasks-competencies/types';
import type { TcStore } from '../../../analytics/tasks-competencies/store';
import { Tc1AvgTasksBlock } from './Tc1AvgTasksBlock';
import { Tc2AvgGroupTasksBlock } from './Tc2AvgGroupTasksBlock';
import { Tc3TasksByStatusBlock } from './Tc3TasksByStatusBlock';
import { Tc4CompetenciesBlock } from './Tc4CompetenciesBlock';
import { Tc5ParticipationBlock } from './Tc5ParticipationBlock';
import { Tc6CompletedChallengesBlock } from './Tc6CompletedChallengesBlock';
import styles from './TasksCompetenciesSection.module.css';

/**
 * Sección "Tareas y competencias" (FR-001 a FR-004): convive con "Actividad y
 * uso" de 002 dentro del mismo dashboard, compartiendo un único botón
 * "Actualizar" (lo controla `DashboardPage`, que también crea el store vía
 * `useTasksCompetencies` y dispara la carga inicial de los seis bloques).
 * Los promedios y estados quedan visibles; las competencias pendientes
 * se agrupan en un detalle sin emitir solicitudes no habilitadas.
 */
export function TasksCompetenciesSection({ state, store }: { state: TcDashboardState; store: TcStore }) {
  return <section aria-labelledby="tareas-competencias-title" className={styles.section}>
    <h2 id="tareas-competencias-title">Tareas y competencias</h2>
    <p>Todo el historial disponible.</p>
    <div className={styles.grid}>
      <Tc1AvgTasksBlock view={state.blocks.TC1.view} retry={() => { void store.retry('TC1'); }} />
      <Tc2AvgGroupTasksBlock
        view={state.blocks.TC2.view} group={state.filters.tc2}
        onChangeGroup={(group) => { void store.setFilterTc2(group); }}
        retry={() => { void store.retry('TC2'); }}
      />
      <Tc3TasksByStatusBlock
        view={state.blocks.TC3.view} filter={state.filters.tc3}
        onChangeFilter={(filter) => { void store.setFilterTc3(filter); }}
        retry={() => { void store.retry('TC3'); }}
      />
    </div>
    <details className="analytics-details"><summary>Indicadores de competencias pendientes</summary>
    <div className={`${styles.grid} ${styles.pending}`}>
      <Tc4CompetenciesBlock view={state.blocks.TC4.view} retry={() => { void store.retry('TC4'); }} />
      <Tc5ParticipationBlock view={state.blocks.TC5.view} retry={() => { void store.retry('TC5'); }} />
      <Tc6CompletedChallengesBlock view={state.blocks.TC6.view} retry={() => { void store.retry('TC6'); }} />
    </div></details>
  </section>;
}
