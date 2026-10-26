import { describe, expect, it } from 'vitest';
import { realDemoEnabled, realGet } from './demo-real';

describe.skipIf(!realDemoEnabled)('API real: guardia informativa de dispositivos; nunca habilita DD4', () => {
  it('el contrato actual entrega modelos sin un campo de marca', async () => {
    const body = await realGet('devices');
    expect(body).toEqual({ labels: expect.any(Array), values: expect.any(Array), percentages: null });
    if (!body || typeof body !== 'object') throw new Error('Contrato de dispositivos inválido');
    expect(Object.keys(body)).not.toContain('brand');
    expect(Object.keys(body)).not.toContain('manufacturer');
  });
});
