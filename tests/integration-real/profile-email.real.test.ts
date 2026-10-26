import { afterAll, describe, expect, it } from 'vitest';
import { createDisposableHarness, profileRealConfig } from './harness';
import { parseAdminResponse } from '../../src/api/adapters/admins';
describe.skipIf(!profileRealConfig)('005 real: email de cuentas descartables', () => {
  const harness = profileRealConfig ? createDisposableHarness(profileRealConfig) : null;
  afterAll(async () => { await harness?.cleanup(); });
  it('confirma perfil, conflicto con otra cuenta de la corrida y límite de longitud', async () => {
    const first = await harness!.createAccount(); const second = await harness!.createAccount();
    const session = await harness!.login(first);
    const email = `${first.username}.updated@example.test`;
    const saved = await session.request('/api/admin/admins/me', 'PATCH', { email }); expect(saved.status).toBe(200);
    expect(parseAdminResponse(saved.data).email).toBe(email);
    expect(parseAdminResponse((await session.request('/api/admin/admins/me')).data).email).toBe(email);
    const duplicate = await session.request('/api/admin/admins/me', 'PATCH', { email: `${second.username}@example.test` });
    expect(duplicate.status).toBe(409);
    // El valor inválido se envía solo por este arnés; la interfaz lo rechaza localmente.
    const invalid = await session.request('/api/admin/admins/me', 'PATCH', { email: `${'a'.repeat(250)}@x.com` });
    expect(invalid.status).toBe(422); expect(invalid.error?.fieldErrors?.length).toBeGreaterThan(0);
  });
});
