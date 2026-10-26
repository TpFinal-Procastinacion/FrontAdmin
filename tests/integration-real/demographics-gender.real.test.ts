import { describe, expect, it } from 'vitest';
import { adaptGender } from '../../src/analytics/demographics/adapters/distribution';
import { emptyEnabled, realDemoEnabled, realGet, referenceEnabled } from './demo-real';

describe.skipIf(!realDemoEnabled)('API real: género', () => {
  it('el resultado cumple el contrato sin cambiar el denominador', async () => {
    const result = adaptGender(await realGet('gender'));
    expect(result.metric).toBe('DD2');
    if (result.metric === 'DD2' && referenceEnabled) {
      expect(result.rows.map(({ raw, count, percentage }) => [raw, count, percentage])).toEqual([
        ['Hombre', 4, 40], ['Mujer', 3, 30], ['No binario', 1, 10], ['sin dato', 2, 20],
      ]);
    }
  });
  it.skipIf(!emptyEnabled)('base vacía devuelve distribución vacía', async () => {
    expect(adaptGender(await realGet('gender'))).toEqual({ metric: 'DD2', rows: [] });
  });
});
