import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/errors';
import { createDemoStore } from '../../src/analytics/demographics/store';
import type { requestProtected } from '../../src/api/client';
import { demoAvailability } from '../../src/analytics/demographics/availability';

const scope = { generation: 1, adminId: 7, timezone: 'America/Argentina/Buenos_Aires' };

describe('coordinador de demografía: memoria, concurrencia y sesión', () => {
  it.each(['network', 'server'] as const)('conserva el último éxito y su hora ante %s, también al reintentar', async (kind) => {
    const client = vi.fn().mockResolvedValueOnce({ avg_age: 24 }).mockRejectedValue(new ApiError(kind));
    const store = createDemoStore(scope, new AbortController().signal, { client, now: () => 1000 });
    await store.ensureLoaded('DD1');
    await store.refreshAll();
    expect(store.getSnapshot().blocks.DD1.view).toEqual({ kind: 'ready', result: { metric: 'DD1', avgAge: 24 }, consultedAt: 1000, stale: { reason: kind } });
    await store.retry('DD1');
    expect(store.getSnapshot().blocks.DD1.view).toMatchObject({ kind: 'ready', consultedAt: 1000, stale: { reason: kind } });
    store.destroy();
  });

  it('ensureLoaded reutiliza un éxito sin volver a consultar', async () => {
    const client = vi.fn().mockResolvedValue({ avg_age: 24 });
    const store = createDemoStore(scope, new AbortController().signal, { client });
    await store.ensureLoaded('DD1');
    await store.ensureLoaded('DD1');
    expect(client).toHaveBeenCalledTimes(1);
    store.destroy();
  });

  it('las llamadas concurrentes comparten la promesa y el resultado', async () => {
    let resolve!: (value: unknown) => void;
    const client = vi.fn<typeof requestProtected>(() => new Promise<unknown>((done) => { resolve = done; }));
    const store = createDemoStore(scope, new AbortController().signal, { client });
    const first = store.ensureLoaded('DD1');
    const second = store.ensureLoaded('DD1');
    expect(second).toBe(first);
    await Promise.resolve();
    resolve({ avg_age: 24 });
    await second;
    expect(store.getSnapshot().blocks.DD1.view.kind).toBe('ready');
    expect(client).toHaveBeenCalledTimes(1);
    store.destroy();
  });

  it.each(['forbidden', 'validation', 'notFound', 'invalidResponse'] as const)('%s oculta el dato previo', async (kind) => {
    const client = vi.fn().mockResolvedValueOnce({ avg_age: 24 }).mockRejectedValueOnce(new ApiError(kind));
    const store = createDemoStore(scope, new AbortController().signal, { client });
    await store.ensureLoaded('DD1');
    await store.retry('DD1');
    expect(store.getSnapshot().blocks.DD1.view.kind).toBe(kind === 'invalidResponse' ? 'invalidResponse' : 'error');
    expect(store.getSnapshot().blocks.DD1.view).not.toHaveProperty('result');
    store.destroy();
  });

  it('abortar la sesión cancela consultas, borra resultados e ignora una respuesta tardía', async () => {
    const session = new AbortController();
    let resolve!: (value: unknown) => void;
    const client = vi.fn<typeof requestProtected>(() => new Promise<unknown>((done) => { resolve = done; }));
    const store = createDemoStore(scope, session.signal, { client });
    const request = store.ensureLoaded('DD1');
    await Promise.resolve();
    const requestSignal = client.mock.calls[0]?.[1]?.signal;
    session.abort();
    expect(requestSignal?.aborted).toBe(true);
    resolve({ avg_age: 99 });
    await request;
    expect(store.getSnapshot().blocks.DD1.view).not.toHaveProperty('result');
    await store.ensureLoaded('DD1');
    expect(client).toHaveBeenCalledTimes(1);
  });

  it('los bloques bloqueados nunca consultan, ni con retry ni con refresh', async () => {
    const client = vi.fn().mockImplementation(async (path: string) => path.endsWith('/gender') ? { labels: [], values: [], percentages: [] } : { avg_age: 24 });
    const store = createDemoStore(scope, new AbortController().signal, { client, availability: {
      ...demoAvailability, DD4: { enabled: false, gates: ['P5'], pendingKind: 'origin-data', message: 'Marca pendiente' },
    } });
    await store.ensureLoaded('DD4');
    await store.retry('DD4');
    expect(client).not.toHaveBeenCalled();
    await store.refreshAll();
    expect(client).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().blocks.DD4.view.kind).toBe('unavailable');
    store.destroy();
  });
});
