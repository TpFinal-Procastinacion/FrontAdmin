import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { configureClient, requestProtected } from '../../src/api/client';


function setup(opts: { generation?: { value: number }; sessionController?: AbortController; expiresAt?: number } = {}) {
  const generation = opts.generation ?? { value: 1 };
  const sessionController = opts.sessionController ?? new AbortController();
  const onUnauthorized = vi.fn();
  configureClient({
    getToken: () => 'tok',
    getExpiresAt: () => opts.expiresAt ?? Date.now() + 60_000,
    getTimezone: () => 'America/Argentina/Buenos_Aires',
    getGeneration: () => generation.value,
    getSessionSignal: () => sessionController.signal,
    onUnauthorized,
  });
  return { generation, sessionController, onUnauthorized };
}

const ok = (body: unknown = {}, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('requestProtected', () => {
  beforeEach(() => vi.restoreAllMocks());
  afterEach(() => configureClient(null));

  it('rechaza antes de fetch una credencial vencida aunque no haya corrido el timer', async () => {
    const { onUnauthorized } = setup({ expiresAt: Date.now() - 1 });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(requestProtected('/api/x', { signal: new AbortController().signal, expectedGeneration: 1 }))
      .rejects.toMatchObject({ kind: 'aborted' });
    expect(fetchMock).not.toHaveBeenCalled();
    expect(onUnauthorized).toHaveBeenCalledWith(1);
  });

  it('adjunta Bearer y X-Client-Timezone', async () => {
    setup();
    const fetchMock = vi.fn().mockResolvedValue(ok({ a: 1 }));
    vi.stubGlobal('fetch', fetchMock);
    const result = await requestProtected('/api/x', {
      query: { n: 1 },
      signal: new AbortController().signal,
      expectedGeneration: 1,
    });
    expect(result).toEqual({ a: 1 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe('http://localhost:8000/api/x?n=1');
    expect(init.headers.Authorization).toBe('Bearer tok');
    expect(init.headers['X-Client-Timezone']).toBe('America/Argentina/Buenos_Aires');
  });

  it.each(['São Tomé', 'a b', 'a&b=c', '100%', "Côte d'Ivoire", ' Argentina '])('codifica country sin alterar %j (004:T002)', async (country) => {
    setup();
    const fetchMock = vi.fn().mockResolvedValue(ok());
    vi.stubGlobal('fetch', fetchMock);
    await requestProtected('/api/x', { query: { country }, signal: new AbortController().signal, expectedGeneration: 1 });
    expect(new URL(fetchMock.mock.calls[0][0]).searchParams.get('country')).toBe(country);
  });

  it('cancela si aborta la señal del llamador', async () => {
    setup();
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, rej) => {
      init.signal?.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError')));
    })));
    const c = new AbortController();
    const p = requestProtected('/api/x', { signal: c.signal, expectedGeneration: 1 });
    c.abort();
    await expect(p).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('cancela si aborta la señal de sesión', async () => {
    const { sessionController } = setup();
    vi.stubGlobal('fetch', vi.fn((_u: string, init: RequestInit) => new Promise((_r, rej) => {
      init.signal?.addEventListener('abort', () => rej(new DOMException('abort', 'AbortError')));
    })));
    const p = requestProtected('/api/x', { signal: new AbortController().signal, expectedGeneration: 1 });
    sessionController.abort();
    await expect(p).rejects.toMatchObject({ kind: 'aborted' });
  });

  it('401 de la generación vigente invoca el manejador', async () => {
    const { onUnauthorized } = setup();
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(ok({ detail: 'x' }, 401)));
    await expect(
      requestProtected('/api/x', { signal: new AbortController().signal, expectedGeneration: 1 }),
    ).rejects.toMatchObject({ kind: 'unauthorized' });
    expect(onUnauthorized).toHaveBeenCalledWith(1);
  });

  it('401 de generación vieja → aborted y sin cerrar la sesión nueva', async () => {
    const { generation, onUnauthorized } = setup();
    vi.stubGlobal('fetch', vi.fn().mockImplementation(async () => {
      generation.value = 2; // la sesión cambió mientras la request volaba
      return ok({ detail: 'x' }, 401);
    }));
    await expect(
      requestProtected('/api/x', { signal: new AbortController().signal, expectedGeneration: 1 }),
    ).rejects.toMatchObject({ kind: 'aborted' });
    expect(onUnauthorized).not.toHaveBeenCalled();
  });

  it('no inicia la request si la generación ya no coincide', async () => {
    setup({ generation: { value: 3 } });
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    await expect(
      requestProtected('/api/x', { signal: new AbortController().signal, expectedGeneration: 1 }),
    ).rejects.toMatchObject({ kind: 'aborted' });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
