import { formatAverage, unitTasksPerUser } from '../../../analytics/tasks-competencies/formatters';
import type { TaskGroup, TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TaskStatusFilter, TC2_OPTIONS } from './TaskStatusFilter';
import { TcBlock } from './TcBlock';

const TITLE: Record<TaskGroup, string> = {
  completed: 'Promedio de tareas completadas por usuario',
  'not-completed': 'Promedio de tareas no completadas por usuario',
};

/** TC2 — tareas del grupo / todos los usuarios sincronizados. */
export function Tc2AvgGroupTasksBlock({ view, group, onChangeGroup, retry }: {
  view: TcBlockView; group: TaskGroup; onChangeGroup: (group: TaskGroup) => void; retry: () => void;
}) {
  const title = view.kind === 'ready' && view.result.metric === 'TC2' ? TITLE[view.result.group] : TITLE[group];
  return <TcBlock title={title} view={view} retry={retry}>
    {view.kind !== 'unavailable' && <p>Sobre todos los usuarios sincronizados, incluidos quienes no tienen tareas.</p>}
    {view.kind !== 'unavailable' && (
      <TaskStatusFilter
        id="tc2-filter" label="Estado de las tareas" options={TC2_OPTIONS} value={group}
        onChange={(value) => onChangeGroup(value as TaskGroup)}
      />
    )}
    {view.kind === 'ready' && view.result.metric === 'TC2' && (
      view.result.avgGroupTasksPerUser === null
        ? <p role="status">Sin datos para calcular el promedio</p>
        : <p><strong>{formatAverage(view.result.avgGroupTasksPerUser)}</strong> {unitTasksPerUser(view.result.avgGroupTasksPerUser)}</p>
    )}
  </TcBlock>;
}
