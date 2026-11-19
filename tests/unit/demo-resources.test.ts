import { describe, expect, it } from 'vitest';
import { demoAvailability } from '../../src/analytics/demographics/availability';
import { demoResources, enabledSubscribers, resourceKey, scopedResourceKey } from '../../src/analytics/demographics/resources';
import type { DemoAvailability } from '../../src/analytics/demographics/types';

describe('recursos y disponibilidad de demografía', () => {
  it.each(['São Tomé', 'a b', 'a&b=c', '100%', '', 'Argentina', 'argentina'])('preserva y codifica %j en la clave', (country) => {
    expect(resourceKey({ r: 'country-filtered', country })).toBe(`country?country=${encodeURIComponent(country)}`);
  });
  it('distingue recursos y scopes; pais y marcas habilitados', () => {
    expect(resourceKey({ r: 'country-global' })).toBe('country');
    expect(Object.keys(demoResources)).toEqual(['age-average', 'gender', 'device-brands', 'country-global', 'country-filtered']);
    expect(enabledSubscribers({ r: 'device-brands' }, demoAvailability)).toEqual(['DD4']);
    expect(demoResources['device-brands']?.path).toBe('/api/admin/analytics/device-brands');
    expect(enabledSubscribers({ r: 'country-global' }, demoAvailability)).toEqual(['DD3']);
    expect(enabledSubscribers({ r: 'country-filtered', country: 'Chile' }, demoAvailability)).toEqual(['DD3']);
    const resource = { r: 'gender' } as const;
    const scope = { generation: 1, adminId: 1, timezone: 'Europe/Madrid' };
    const keys = [scope, { ...scope, generation: 2 }, { ...scope, adminId: 2 }, { ...scope, timezone: 'UTC' }].map((item) => scopedResourceKey(item, resource));
    expect(new Set(keys).size).toBe(4);
  });
  it('el tipo exige evidencia para habilitar una métrica', () => {
    // @ts-expect-error enabled exige reviewRef.
    const invalid: DemoAvailability = { enabled: true };
    expect(invalid).not.toHaveProperty('reviewRef');
  });
});
