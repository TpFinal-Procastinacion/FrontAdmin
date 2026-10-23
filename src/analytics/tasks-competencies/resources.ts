import type { ResourceId } from './types';

/** Key canónica de un recurso: `${r}?status=${status}` o `challenges-summary` (data-model §2). */
export function resourceKey(resource: ResourceId): string {
  if (resource.r === 'challenges-summary') return 'challenges-summary';
  return `${resource.r}?status=${resource.status}`;
}

export function resourcePath(resource: ResourceId): string {
  if (resource.r === 'tasks-summary') return '/api/admin/analytics/tasks/summary';
  if (resource.r === 'tasks-by-status') return '/api/admin/analytics/tasks/by-status';
  return '/api/admin/analytics/challenges/summary';
}

export function resourceQuery(resource: ResourceId): Record<string, string> | undefined {
  if (resource.r === 'challenges-summary') return undefined;
  return { status: resource.status };
}
