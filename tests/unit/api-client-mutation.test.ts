import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureClient, requestProtectedMutation } from '../../src/api/client';

function setup() {
  const generation = { value: 1 };
  const session = new AbortController();
  const onUnauthorized = vi.fn();
  configureClient({ getToken: () => 'simulated-token', getGeneration: () => generation.value, getExpiresAt: () => Date.now() + 60_000, getTimezone: () => 'UTC', getSessionSignal: () => session.signal, onUnauthorized });
  return { generation, session, onUnauthorized };
}
const ok = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
describe('SP-3: escritura protegida', () => {
  afterEach(() => configureClient(null));
  it('PATCH adjunta headers y JSON sin transformar el cuerpo', async () => {
    setup(); const fetcher = vi.fn().mockResolvedValue(ok({ updated: 'test' })); vi.stubGlobal('fetch', fetcher);
    const body = { current_password: crypto.randomUUID(), new_password: crypto.randomUUID() };
    await requestProtectedMutation('/api/test', { method: 'PATCH', body, expectedGeneration: 1, forbidden: 'caller' });
    expect(fetcher.mock.calls[0][1]).toMatchObject({ method: 'PATCH', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', Authorization: 'Bearer simulated-token', 'X-Client-Timezone': 'UTC' } });
  });
  it('403 llega al llamador sin cerrar sesión', async () => {
    const { onUnauthorized } = setup(); vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({}, 403)));
    await expect(requestProtectedMutation('/api/test', { method: 'PATCH', body: {}, expectedGeneration: 1, forbidden: 'caller' })).rejects.toMatchObject({ kind: 'forbidden' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
  it('401 concurrentes notifican una sola vez aunque el consumidor aún no haya renderizado', async () => {
    const { onUnauthorized } = setup(); vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => ok({}, 401)));
    const options = { method: 'PATCH', body: {}, expectedGeneration: 1, forbidden: 'global' } as const;
    await Promise.allSettled([requestProtectedMutation('/api/test', options), requestProtectedMutation('/api/test', options)]);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
  });
  it('descarta un 401 de otra generación', async () => {
    const { generation, onUnauthorized } = setup();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => { generation.value++; return ok({}, 401); }));
    await expect(requestProtectedMutation('/api/test', { method: 'PATCH', body: {}, expectedGeneration: 1, forbidden: 'global' })).rejects.toMatchObject({ kind: 'aborted' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });
  it('el aborto de sesión cancela una escritura', async () => {
    const { session } = setup();
    vi.stubGlobal('fetch', vi.fn((_url, init) => new Promise((_resolve, reject) => init.signal.addEventListener('abort', () => reject(new Error('aborted'))))));
    const pending = requestProtectedMutation('/api/test', { method: 'PATCH', body: {}, expectedGeneration: 1, forbidden: 'global' });
    session.abort(); await expect(pending).rejects.toMatchObject({ kind: 'aborted' });
  });
});
