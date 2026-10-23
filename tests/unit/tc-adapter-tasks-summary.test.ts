import { describe, expect, it } from 'vitest';
import { adaptTasksSummaryTC1, adaptTasksSummaryTC2 } from '../../src/analytics/tasks-competencies/adapters/tasks-summary';

describe('adaptTasksSummaryTC1', () => {
  it('lee avg_tasks_per_user sin depender del eco de status_filter', () => {
    expect(adaptTasksSummaryTC1({ avg_tasks_per_user: 0.6, status_filter: 'otra-cosa' }).avgTasksPerUser).toBeCloseTo(0.6);
  });
  it('acepta string numérica y null', () => {
    expect(adaptTasksSummaryTC1({ avg_tasks_per_user: '0.6000000000000000' }).avgTasksPerUser).toBeCloseTo(0.6);
    expect(adaptTasksSummaryTC1({ avg_tasks_per_user: null }).avgTasksPerUser).toBeNull();
  });
});

describe('adaptTasksSummaryTC2', () => {
  it('exige status_filter presente e igual al solicitado', () => {
    expect(() => adaptTasksSummaryTC2({ avg_completed_tasks_per_user: 0.4 }, 'completed')).toThrowError();
    expect(() => adaptTasksSummaryTC2({ avg_completed_tasks_per_user: 0.4, status_filter: 'not-completed' }, 'completed')).toThrowError();
  });
  it('con not-completed el campo contiene el promedio de no completadas', () => {
    const result = adaptTasksSummaryTC2({ avg_completed_tasks_per_user: 0.2, status_filter: 'not-completed' }, 'not-completed');
    expect(result.group).toBe('not-completed');
    expect(result.avgGroupTasksPerUser).toBeCloseTo(0.2);
  });
});
