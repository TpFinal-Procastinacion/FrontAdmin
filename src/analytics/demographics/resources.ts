import { adaptAgeAverage } from './adapters/age-average';
import { adaptGender, adaptDeviceBrands } from './adapters/distribution';
import { adaptCountryGlobal, adaptCountryFiltered } from './adapters/country';
import type { DemoAvailabilityRegistry, DemoBlockId, DemoResourceId, DemoResult, DemoSessionScope } from './types';

/** Identidad del recurso; el filtro conserva el texto exacto y se codifica. */
export function resourceKey(resource: DemoResourceId): string {
  if (resource.r === 'country-global') return 'country';
  if (resource.r === 'country-filtered') return `country?country=${encodeURIComponent(resource.country)}`;
  return resource.r;
}

export function scopedResourceKey(scope: DemoSessionScope, resource: DemoResourceId): string {
  return `${scope.generation}:${scope.adminId}:${scope.timezone}|${resourceKey(resource)}`;
}

export interface DemoResourceDefinition {
  block: DemoBlockId;
  path: string;
  adapt: (data: unknown, resource: DemoResourceId) => DemoResult;
}
export type DemoResourceRegistry = Readonly<Partial<Record<DemoResourceId['r'], DemoResourceDefinition>>>;

export const demoResources: DemoResourceRegistry = {
  'age-average': { block: 'DD1', path: '/api/admin/analytics/age/average', adapt: adaptAgeAverage },
  gender: { block: 'DD2', path: '/api/admin/analytics/gender', adapt: adaptGender },
  'device-brands': { block: 'DD4', path: '/api/admin/analytics/device-brands', adapt: adaptDeviceBrands },
  'country-global': { block: 'DD3', path: '/api/admin/analytics/country', adapt: adaptCountryGlobal },
  'country-filtered': { block: 'DD3', path: '/api/admin/analytics/country', adapt: adaptCountryFiltered },
};

export function resourcePath(resource: DemoResourceId): string | undefined {
  return demoResources[resource.r]?.path;
}

export function enabledSubscribers(resource: DemoResourceId, availability: DemoAvailabilityRegistry, registry: DemoResourceRegistry = demoResources): DemoBlockId[] {
  const definition = registry[resource.r];
  return definition && availability[definition.block].enabled ? [definition.block] : [];
}
