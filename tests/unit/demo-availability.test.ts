import { describe, expect, it } from 'vitest';
import { demoAvailability } from '../../src/analytics/demographics/availability';

describe('demoAvailability', () => {
  it('DD1 y DD2 están habilitados con reviewRef', () => {
    expect(demoAvailability.DD1.enabled).toBe(true);
    expect(demoAvailability.DD2.enabled).toBe(true);
    if (demoAvailability.DD1.enabled) expect(demoAvailability.DD1.reviewRef).toBeTruthy();
    if (demoAvailability.DD2.enabled) expect(demoAvailability.DD2.reviewRef).toBeTruthy();
  });
  it('DD3 está disabled con gate P10 y pendingKind backend-cache', () => {
    const dd3 = demoAvailability.DD3;
    expect(dd3.enabled).toBe(false);
    if (!dd3.enabled) {
      expect(dd3.gates).toContain('P10');
      expect(dd3.pendingKind).toBe('backend-cache');
      expect(dd3.message).toBe('No disponible por ahora: la distribución por país está en revisión');
    }
  });
  it('DD4 está disabled con gate P5 y pendingKind origin-data', () => {
    const dd4 = demoAvailability.DD4;
    expect(dd4.enabled).toBe(false);
    if (!dd4.enabled) {
      expect(dd4.gates).toContain('P5');
      expect(dd4.pendingKind).toBe('origin-data');
      expect(dd4.message).toBe('No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas');
    }
  });
});
