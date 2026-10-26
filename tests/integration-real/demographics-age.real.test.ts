import { describe, expect, it } from 'vitest';
import { adaptAgeAverage } from '../../src/analytics/demographics/adapters/age-average';
import { record } from '../../src/analytics/demographics/adapters/common';
import { checkRealCors, coldCacheEnabled, emptyEnabled, realDemoEnabled, realGet, referenceEnabled } from './demo-real';

describe.skipIf(!realDemoEnabled)('API real: edad (no certifica caché fría sin preparación externa)', () => {
  it.skipIf(!coldCacheEnabled)('cache miss numérico y cache hit textual (preparación externa explícita)', async () => {
    const first = record(await realGet('age/average'));
    const second = record(await realGet('age/average'));
    expect(typeof first.avg_age).toBe('number');
    expect(typeof second.avg_age).toBe('string');
    expect(adaptAgeAverage(first)).toEqual(adaptAgeAverage(second));
  });
  it('dos lecturas conservan el valor adaptado con número o texto', async () => {
    const first = adaptAgeAverage(await realGet('age/average'));
    const second = adaptAgeAverage(await realGet('age/average'));
    expect(first).toEqual(second);
    if (referenceEnabled) expect(first).toEqual({ metric: 'DD1', avgAge: 24 });
  });
  it.skipIf(!emptyEnabled)('base de prueba sin edades devuelve null', async () => {
    expect(adaptAgeAverage(await realGet('age/average'))).toEqual({ metric: 'DD1', avgAge: null });
  });
  it('preflight real desde el origen del panel (P1; completar con navegador)', checkRealCors);
});
