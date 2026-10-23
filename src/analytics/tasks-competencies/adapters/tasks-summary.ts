import { ApiError } from '../../../api/errors';
import { readAverage, record } from './common';
import type { TaskGroup, TcResult } from '../types';

/**
 * TC1 lee `avg_tasks_per_user` sin depender del eco (TC1 no valida `status_filter`).
 * TC2 lee `avg_completed_tasks_per_user` y exige que `status_filter` esté presente
 * y coincida con el solicitado; si no, `invalidResponse`. Con `not-completed` el
 * campo contiene el promedio de NO completadas (nombre de campo engañoso, D-4):
 * esta es la única pieza del código que conoce esa semántica.
 */
export function adaptTasksSummaryTC1(data: unknown): Extract<TcResult, { metric: 'TC1' }> {
  const d = record(data);
  const avgTasksPerUser = readAverage(d.avg_tasks_per_user, { allowNumericString: true });
  return { metric: 'TC1', avgTasksPerUser };
}

export function adaptTasksSummaryTC2(data: unknown, requested: TaskGroup): Extract<TcResult, { metric: 'TC2' }> {
  const d = record(data);
  if (d.status_filter !== requested) throw new ApiError('invalidResponse');
  const avgGroupTasksPerUser = readAverage(d.avg_completed_tasks_per_user, { allowNumericString: true });
  return { metric: 'TC2', group: requested, avgGroupTasksPerUser };
}
