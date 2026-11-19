import { describe, expect, it } from 'vitest';
import { demoAvailability } from '../../src/analytics/demographics/availability';

describe('demoAvailability', () => {
  it('DD1 y DD2 están habilitados con reviewRef', () => {
    expect(demoAvailability.DD1.enabled).toBe(true);
    expect(demoAvailability.DD2.enabled).toBe(true);
    if (demoAvailability.DD1.enabled) expect(demoAvailability.DD1.reviewRef).toBeTruthy();
    if (demoAvailability.DD2.enabled) expect(demoAvailability.DD2.reviewRef).toBeTruthy();
  });
  it('DD3 habilitada con referencia a evidencia real P10', () => {
    const dd3 = demoAvailability.DD3;
    expect(dd3.enabled).toBe(true);
    expect(dd3.enabled && dd3.reviewRef).toContain('verificacion-tareas-pais');
  });
  it('DD4 habilitada con evidencia de marcas explicitas', () => {
    const dd4 = demoAvailability.DD4;
    expect(dd4.enabled).toBe(true);
    expect(dd4.enabled && dd4.reviewRef).toContain('marcas-de-dispositivo');
  });
});
