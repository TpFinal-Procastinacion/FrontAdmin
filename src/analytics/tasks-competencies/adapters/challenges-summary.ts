import { readAverage, readCount, record } from './common';
import type { TcResult } from '../types';

/**
 * TC4/TC5/TC6 comparten el recurso `challenges-summary` pero se proyectan de
 * forma independiente: ninguna se deriva de otra (FR-027). Un campo inválido
 * invalida solo a su proyección. Los campos de bloques `disabled` no se leen
 * ni se validan (FR-029): por eso cada función toma solo lo suyo.
 */
export function adaptChallengesSummaryTC4(data: unknown): Extract<TcResult, { metric: 'TC4' }> {
  const d = record(data);
  return { metric: 'TC4', totalChallenges: readCount(d.total_challenges) };
}

export function adaptChallengesSummaryTC5(data: unknown): Extract<TcResult, { metric: 'TC5' }> {
  const d = record(data);
  return { metric: 'TC5', avgChallengesPerUser: readAverage(d.avg_challenges_per_user, { allowNumericString: true }) };
}

export function adaptChallengesSummaryTC6(data: unknown): Extract<TcResult, { metric: 'TC6' }> {
  const d = record(data);
  return {
    metric: 'TC6',
    avgCompletedChallengesPerUser: readAverage(d.avg_completed_challenges_per_user, { allowNumericString: true }),
  };
}
