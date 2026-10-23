import { formatCount, unitCompetencies } from '../../../analytics/tasks-competencies/formatters';
import type { TcBlockView } from '../../../analytics/tasks-competencies/types';
import { TcBlock } from './TcBlock';

/** TC4 — Cantidad total de competencias (bloqueada por P4 + E4). */
export function Tc4CompetenciesBlock({ view, retry }: { view: TcBlockView; retry: () => void }) {
  return <TcBlock title="Competencias" view={view} retry={retry}>
    {view.kind === 'ready' && view.result.metric === 'TC4' && (
      view.result.totalChallenges === 0
        ? <p role="status">Todavía no hay competencias</p>
        : <p><strong>{formatCount(view.result.totalChallenges)}</strong> {unitCompetencies(view.result.totalChallenges)}</p>
    )}
  </TcBlock>;
}
