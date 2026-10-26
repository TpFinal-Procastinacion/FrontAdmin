import type { TaskStatusFilter, TcBlockView } from '../../../analytics/tasks-competencies/types';
import { Tc3Bars } from './Tc3Bars';
import { Tc3Table } from './Tc3Table';
import { TaskStatusFilter as FilterControl, TC3_OPTIONS } from './TaskStatusFilter';
import { TcBlock } from './TcBlock';

const HELP: Record<TaskStatusFilter, string> = {
  all: '',
  completed: '',
  'not-completed': 'Incluye todos los estados distintos de completada.',
};

/** TC3 — Tareas por estado (única métrica habilitada hoy). */
export function Tc3TasksByStatusBlock({ view, filter, onChangeFilter, retry }: {
  view: TcBlockView; filter: TaskStatusFilter; onChangeFilter: (filter: TaskStatusFilter) => void; retry: () => void;
}) {
  return <TcBlock title="Tareas por estado" view={view} retry={retry}>
    <FilterControl
      id="tc3-filter" label="Estado de las tareas" options={TC3_OPTIONS} value={filter}
      onChange={(value) => onChangeFilter(value)}
    />
    <p>Todo el historial disponible.</p>
    {HELP[filter] && <p>{HELP[filter]}</p>}
    {view.kind === 'empty' && <p role="status">
      {filter === 'all' ? 'Todavía no hay tareas registradas'
        : filter === 'completed' ? 'No hay tareas completadas registradas'
        : 'No hay tareas no completadas registradas'}
    </p>}
    {view.kind === 'ready' && view.result.metric === 'TC3' && <>
      <Tc3Bars rows={view.result.rows} />
      <details className="analytics-details"><summary>Ver datos de tareas por estado</summary><Tc3Table rows={view.result.rows} filter={view.result.filter} /></details>
    </>}
  </TcBlock>;
}
