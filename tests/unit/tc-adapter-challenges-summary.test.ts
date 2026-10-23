import { describe, expect, it } from 'vitest';
import {
  adaptChallengesSummaryTC4,
  adaptChallengesSummaryTC5,
  adaptChallengesSummaryTC6,
} from '../../src/analytics/tasks-competencies/adapters/challenges-summary';

describe('adapters de challenges-summary (TC4/TC5/TC6)', () => {
  const data = { total_challenges: 2, avg_challenges_per_user: 0.5, avg_completed_challenges_per_user: 0.3 };
  it('cada proyección lee solo su campo, ninguna deriva de otra', () => {
    expect(adaptChallengesSummaryTC4(data).totalChallenges).toBe(2);
    expect(adaptChallengesSummaryTC5(data).avgChallengesPerUser).toBeCloseTo(0.5);
    expect(adaptChallengesSummaryTC6(data).avgCompletedChallengesPerUser).toBeCloseTo(0.3);
  });
  it('total_challenges = 0 es válido', () => {
    expect(adaptChallengesSummaryTC4({ total_challenges: 0 }).totalChallenges).toBe(0);
  });
  it('null es "sin datos" para los promedios', () => {
    expect(adaptChallengesSummaryTC5({ avg_challenges_per_user: null }).avgChallengesPerUser).toBeNull();
    expect(adaptChallengesSummaryTC6({ avg_completed_challenges_per_user: null }).avgCompletedChallengesPerUser).toBeNull();
  });
});
