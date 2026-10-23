import { formatAverage, unitCompletedChallengesPerUser } from '../../../analytics/tasks-competencies/formatters';
import type { TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TcBlock } from './TcBlock';

/** TC6 — Promedio de desafíos completados por usuario (bloqueada por P3/P4/E3/E4). */
export function Tc6CompletedChallengesBlock({ view, retry }: { view: TcBlockView; retry: () => void }) {
  return <TcBlock title="Desafíos completados por usuario (promedio)" view={view} retry={retry}>
    {view.kind === 'ready' && view.result.metric === 'TC6' && (
      view.result.avgCompletedChallengesPerUser === null
        ? <p role="status">Sin datos para calcular el promedio</p>
        : <p><strong>{formatAverage(view.result.avgCompletedChallengesPerUser)}</strong> {unitCompletedChallengesPerUser(view.result.avgCompletedChallengesPerUser)}</p>
    )}
  </TcBlock>;
}
