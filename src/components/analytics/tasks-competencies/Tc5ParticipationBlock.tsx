import { formatAverage, unitCompetenciesPerUser } from '../../../analytics/tasks-competencies/formatters';
import type { TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TcBlock } from './TcBlock';

/** TC5 — Promedio de competencias en las que participa cada usuario (bloqueada por P3/P4/E2/E4). */
export function Tc5ParticipationBlock({ view, retry }: { view: TcBlockView; retry: () => void }) {
  return <TcBlock title="Competencias en las que participa cada usuario (promedio)" view={view} retry={retry}>
    {view.kind === 'ready' && view.result.metric === 'TC5' && (
      view.result.avgChallengesPerUser === null
        ? <p role="status">Sin datos para calcular el promedio</p>
        : <p><strong>{formatAverage(view.result.avgChallengesPerUser)}</strong> {unitCompetenciesPerUser(view.result.avgChallengesPerUser)}</p>
    )}
  </TcBlock>;
}
