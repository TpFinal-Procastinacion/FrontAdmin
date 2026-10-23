import { formatAverage, unitTasksPerUser } from '../../../analytics/tasks-competencies/formatters';
import type { TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TcBlock } from './TcBlock';

/** TC1 — Promedio de tareas registradas por usuario (bloqueada por P3). */
export function Tc1AvgTasksBlock({ view, retry }: { view: TcBlockView; retry: () => void }) {
  return <TcBlock title="Promedio de tareas registradas por usuario" view={view} retry={retry}>
    {view.kind === 'ready' && view.result.metric === 'TC1' && (
      view.result.avgTasksPerUser === null
        ? <p role="status">Sin datos para calcular el promedio</p>
        : <p><strong>{formatAverage(view.result.avgTasksPerUser)}</strong> {unitTasksPerUser(view.result.avgTasksPerUser)}</p>
    )}
  </TcBlock>;
}
