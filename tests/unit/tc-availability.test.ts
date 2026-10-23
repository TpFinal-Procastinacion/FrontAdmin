import { describe, expect, it } from 'vitest';
import { tcAvailability } from '../../src/analytics/tasks-competencies/availability';

describe('tcAvailability', () => {
  it('TC3 está habilitado; el resto no', () => {
    expect(tcAvailability.TC3.enabled).toBe(true);
    expect(tcAvailability.TC1.enabled).toBe(false);
    expect(tcAvailability.TC2.enabled).toBe(false);
    expect(tcAvailability.TC4.enabled).toBe(false);
    expect(tcAvailability.TC5.enabled).toBe(false);
    expect(tcAvailability.TC6.enabled).toBe(false);
  });
  it('TC3 tiene reviewRef', () => {
    expect(tcAvailability.TC3.enabled && tcAvailability.TC3.reviewRef).toBeTruthy();
  });
  it('gates correctos por métrica', () => {
    expect(!tcAvailability.TC1.enabled && tcAvailability.TC1.gates).toEqual(['P3']);
    expect(!tcAvailability.TC4.enabled && tcAvailability.TC4.gates).toEqual(['P4', 'E4']);
    expect(!tcAvailability.TC5.enabled && tcAvailability.TC5.gates).toEqual(['P3', 'P4', 'E2', 'E4']);
    expect(!tcAvailability.TC6.enabled && tcAvailability.TC6.gates).toEqual(['P3', 'P4', 'E3', 'E4']);
  });
});
