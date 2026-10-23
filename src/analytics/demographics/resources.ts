import type { DemoResourceId } from './types';

/** Key canónica de un recurso de demografía (data-model §2). DD3/DD4 no tienen recurso registrado. */
export function resourceKey(resource: DemoResourceId): string {
  return resource.r;
}

export function resourcePath(resource: DemoResourceId): string {
  if (resource.r === 'age-average') return '/api/admin/analytics/age/average';
  return '/api/admin/analytics/gender';
}
