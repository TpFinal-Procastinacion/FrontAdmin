import { afterAll, describe, expect, it } from 'vitest';
import { createDisposableHarness, profileRealConfig } from './harness';
describe.skipIf(!profileRealConfig)('005 real: contraseña, errores y limitaciones del servidor', () => {
  const harness = profileRealConfig ? createDisposableHarness(profileRealConfig) : null;
  afterAll(async () => { await harness?.cleanup(); });
  it('distingue 403/422, comprueba PE-1 sin imprimir input y conserva los tokens anteriores (PE-2)', async () => {
    const account = await harness!.createAccount(); const session = await harness!.login(account); const otherSession = await harness!.login(account);
    const next = crypto.randomUUID();
    expect((await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: crypto.randomUUID(), new_password: next })).status).toBe(403);
    expect((await session.request('/api/admin/admins/me')).status).toBe(200);
    const invalid = await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: account.password, new_password: 'x' });
    expect(invalid.status).toBe(422);
    // Una falla informa solo el booleano de exposición; jamás el input recibido.
    expect(invalid.secretInput, 'PE-1: la respuesta de validación no debe exponer input secreto').toBe(false);
    const same = await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: account.password, new_password: account.password });
    expect(same.status).toBe(422); expect(same.error?.textDetail).toBe(true);
    expect((await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: account.password, new_password: next })).status).toBe(200);
    expect((await session.request('/api/admin/admins/me')).status).toBe(200);
    expect((await otherSession.request('/api/admin/admins/me')).status).toBe(200);
  });
  it.each([72, 73, 128])('observa aceptación/rechazo con %i bytes ASCII, sin agregar límites al panel', async (bytes) => {
    const account = await harness!.createAccount(); const session = await harness!.login(account);
    const next = crypto.randomUUID().replaceAll('-', '').repeat(4).slice(0, bytes);
    const result = await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: account.password, new_password: next });
    expect([200, 400, 422, 500], harness!.report({ bytes, status: result.status })).toContain(result.status);
    if (result.status === 200) await harness!.login({ username: account.username, password: next });
  });
  it.each([72, 73, 128])('observa %i bytes UTF-8 multibyte (PE-4)', async (bytes) => {
    const account = await harness!.createAccount(); const session = await harness!.login(account);
    const salt = crypto.randomUUID().slice(0, 8);
    const remaining = bytes - salt.length;
    const next = salt + 'é'.repeat(Math.floor(remaining / 2)) + (remaining % 2 ? 'x' : '');
    expect(new TextEncoder().encode(next).length).toBe(bytes);
    const result = await session.request('/api/admin/admins/me/password', 'PATCH', { current_password: account.password, new_password: next });
    expect([200, 400, 422, 500], harness!.report({ bytes, status: result.status })).toContain(result.status);
  });
});
