import { afterAll, describe, expect, it } from 'vitest';
import { createDisposableHarness, profileRealConfig } from './harness';
import { parseAdminResponse } from '../../src/api/adapters/admins';
// El proxy de pruebas debe cortar únicamente la respuesta PATCH después de que el servidor la aplique.
const proxy = import.meta.env.E2E_FAULT_PROXY_URL;
describe.skipIf(!profileRealConfig || !proxy)('005 real: transporte con respuesta perdida; completar revisión de UI', () => {
  const harness = profileRealConfig ? createDisposableHarness(profileRealConfig) : null;
  afterAll(async () => { await harness?.cleanup(); });
  it('la lectura directa permite comprobar el email tras un resultado no confirmado, sin repetir PATCH', async () => {
    const account = await harness!.createAccount(); const proxied = await harness!.login(account, proxy);
    const email = `${account.username}.fault@example.test`;
    const result = await proxied.request('/api/admin/admins/me', 'PATCH', { email });
    expect(result.status).toBe(0); expect(result.error?.kind).toBe('network');
    const direct = await harness!.login(account);
    expect(parseAdminResponse((await direct.request('/api/admin/admins/me')).data).email).toBe(email);
  });
});
