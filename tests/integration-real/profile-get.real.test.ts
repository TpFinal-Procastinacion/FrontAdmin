import { afterAll, describe, expect, it } from 'vitest';
import { createDisposableHarness, profileRealConfig } from './harness';
import { parseAdminResponse } from '../../src/api/adapters/admins';
describe.skipIf(!profileRealConfig)('005 real: consultar perfil con cuentas de la corrida', () => {
  const harness = profileRealConfig ? createDisposableHarness(profileRealConfig) : null;
  afterAll(async () => { await harness?.cleanup(); });
  it('GET devuelve la identidad creada y, tras eliminarla, el token recibe 404', async () => {
    const account = await harness!.createAccount(); const session = await harness!.login(account);
    const result = await session.request('/api/admin/admins/me'); expect(result.status).toBe(200);
    expect(parseAdminResponse(result.data).username).toBe(account.username);
    await harness!.removeAccount(account);
    expect((await session.request('/api/admin/admins/me')).status).toBe(404);
  });
  it('preflight incluye origen y headers del panel; completar con navegador real', async () => {
    const origin = import.meta.env.E2E_PANEL_ORIGIN ?? 'http://localhost:5173';
    const response = await fetch(`${profileRealConfig!.baseUrl}/api/admin/admins/me`, { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': 'PATCH', 'Access-Control-Request-Headers': 'authorization,content-type,x-client-timezone' }, signal: AbortSignal.timeout(15000) });
    expect(response.ok).toBe(true); expect([origin, '*']).toContain(response.headers.get('Access-Control-Allow-Origin'));
    expect(response.headers.get('Access-Control-Allow-Methods')).toMatch(/PATCH/);
  });
});
