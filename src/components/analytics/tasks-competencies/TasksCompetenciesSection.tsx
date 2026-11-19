import type { TcDashboardState } from '../../../analytics/tasks-competencies/types';
import type { TcStore } from '../../../analytics/tasks-competencies/store';
import { Tc1AvgTasksBlock } from './Tc1AvgTasksBlock';
import { Tc2AvgGroupTasksBlock } from './Tc2AvgGroupTasksBlock';
import { Tc3TasksByStatusBlock } from './Tc3TasksByStatusBlock';
import styles from './TasksCompetenciesSection.module.css';

/** Promedios y distribución de tareas; competencias retiradas del panel por pedido del usuario. */
export function TasksCompetenciesSection({ state, store }: { state: TcDashboardState; store: TcStore }) {
  return <section aria-labelledby="tareas-competencias-title" className={styles.section}>
    <h2 id="tareas-competencias-title">Tareas</h2>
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

  </section>;
}
