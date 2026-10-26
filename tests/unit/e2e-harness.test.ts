import { describe, expect, it } from 'vitest';
import { createDisposableHarness, readHarnessConfig, redactReport } from '../integration-real/harness';
const config = { baseUrl: 'http://test.invalid', username: 'qa-root', password: crypto.randomUUID() };
function backend(protectedRole = false) {
  const calls: { method: string; username?: string }[] = [];
  let created = '';
  const fetcher: typeof fetch = async (input, init) => {
    const path = new URL(String(input)).pathname;
    const method = init?.method ?? 'GET';
    calls.push({ method });
    if (path.endsWith('/auth/login')) return new Response(JSON.stringify({ access_token: crypto.randomUUID() }));
    if (method === 'POST') created = JSON.parse(String(init?.body)).username;
    if (method === 'DELETE') return new Response('{}');
    return new Response(JSON.stringify({ admin_id: 2, username: created, email: null, rol: protectedRole && method === 'GET' ? 'SUPERADMIN' : 'Admin', is_active: true }));
  };
  return { calls, fetcher };
}
describe('arnés real: habilitación, propiedad y redacción', () => {
  it('no se habilita sin bandera, URL de pruebas y credenciales explícitas', () => {
    expect(readHarnessConfig({})).toBeNull();
    expect(readHarnessConfig({ E2E_ALLOW_MUTATIONS: '1' })).toBeNull();
    expect(readHarnessConfig({ E2E_TEST_API_URL: 'http://test.invalid' })).toBeNull();
  });
  it('un registro vacío no autentica ni borra nada', async () => {
    const { calls, fetcher } = backend(); const harness = createDisposableHarness(config, { fetcher });
    await harness.cleanup(); expect(calls).toEqual([]);
  });
  it('solo limpia las cuentas registradas con prefijo de la corrida y rol Admin', async () => {
    const { calls, fetcher } = backend(); const harness = createDisposableHarness(config, { fetcher });
    const account = await harness.createAccount();
    expect(account.username).toMatch(/^e2e005_[a-f0-9]+_1$/);
    expect(JSON.stringify(account)).not.toContain(account.password);
    await harness.cleanup(); expect(calls.map(({ method }) => method)).toEqual(['POST', 'POST', 'GET', 'DELETE']);
    expect(harness.registeredUsernames()).toEqual([]);
  });
  it('no modifica una cuenta no registrada ni al superadministrador', async () => {
    const { calls, fetcher } = backend(); const harness = createDisposableHarness(config, { fetcher });
    await expect(harness.removeAccount({ username: config.username, password: '' })).rejects.toThrow();
    await expect(harness.removeAccount({ username: 'preexisting', password: '' })).rejects.toThrow();
    await expect(harness.updateAccount({ username: 'preexisting', password: '' }, { is_active: false })).rejects.toThrow();
    expect(calls).toEqual([]);
  });
  it('006 revalida identidad y rol antes de actualizar, y sanea contraseñas de restablecimiento', async () => {
    const protectedBackend = backend(true); const protectedHarness = createDisposableHarness(config, { fetcher: protectedBackend.fetcher });
    const protectedAccount = await protectedHarness.createAccount(); await expect(protectedHarness.updateAccount(protectedAccount, { is_active: false })).rejects.toThrow();
    expect(protectedBackend.calls.some(call => call.method === 'PATCH')).toBe(false);
    const simulated = backend(); const harness = createDisposableHarness(config, { fetcher: simulated.fetcher }); const account = await harness.createAccount(); const password = crypto.randomUUID();
    await harness.updateAccount(account, { password }); expect(harness.report({ note: `secreto ${password}` })).not.toContain(password); await harness.cleanup();
  });
  it('revalida el rol antes de borrar y se detiene si ahora es protegido', async () => {
    const { calls, fetcher } = backend(true); const harness = createDisposableHarness(config, { fetcher });
    await harness.createAccount(); await expect(harness.cleanup()).rejects.toThrow();
    expect(calls.some(({ method }) => method === 'DELETE')).toBe(false);
  });
  it('redacta secretos aun si aparecen dentro de otro texto de un reporte', () => {
    const secret = crypto.randomUUID();
    const report = redactReport({ password: secret, detail: `prefix ${secret}`, nested: { input: secret, access_token: secret } }, [secret]);
    expect(report.includes(secret)).toBe(false); expect(report).toContain('[omitido]');
  });
});
