import { StrictMode, useEffect } from 'react';
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { ApiError } from '../../src/api/errors';
import type { ProtectedOptions, requestProtected } from '../../src/api/client';
import { demoAvailability } from '../../src/analytics/demographics/availability';
import { demoResources, type DemoResourceRegistry } from '../../src/analytics/demographics/resources';
import { createDemoStore } from '../../src/analytics/demographics/store';

const scope = { generation: 1, adminId: 1, timezone: 'UTC' };
// Infraestructura simulada: no registra /country ni certifica P10.
const availability = { ...demoAvailability, DD3: { enabled: true as const, reviewRef: 'test-only' } };
const resources: DemoResourceRegistry = {
  ...demoResources,
  'country-global': { block: 'DD3', path: '/__test__/global', adapt: () => ({ metric: 'DD3', view: 'global', rows: [], options: [] }) },
  'country-filtered': { block: 'DD3', path: '/__test__/selected', adapt: (data, resource) => {
    if (resource.r !== 'country-filtered' || typeof data !== 'number') throw new ApiError('invalidResponse');
    return { metric: 'DD3', view: 'selected', country: resource.country, found: true, count: data, percentage: 20 };
  } },
};

function controlled() {
  const requests: { options: ProtectedOptions; resolve: (value: unknown) => void; reject: (reason: unknown) => void }[] = [];
  const client = vi.fn<typeof requestProtected>((_path, options) => new Promise((resolve, reject) => requests.push({ options, resolve, reject })));
  const session = new AbortController();
  const store = createDemoStore(scope, session.signal, { availability, resources, client, now: () => 1234 });
  return { store, client, requests, session };
}

describe('slots, identidad y descarte con recursos exclusivamente simulados', () => {
  it('20 cambios desordenados: gana el último; aborta anteriores y no publica sus errores', async () => {
    const { store, requests } = controlled();
    const pending: Promise<void>[] = [];
    for (let i = 0; i < 20; i++) {
      pending.push(store.applyCountry(`País ${i}`));
      await Promise.resolve();
    }
    expect(requests).toHaveLength(20);
    expect(requests.slice(0, 19).every(({ options }) => options.signal.aborted)).toBe(true);
    requests[19].resolve(20);
    for (let i = 18; i >= 0; i--) {
      if (i % 2) requests[i].reject(new ApiError('server'));
      else requests[i].resolve(i);
    }
    await Promise.all(pending);
    expect(store.getSnapshot().countryView).toMatchObject({ kind: 'ready', result: { country: 'País 19', count: 20 } });
    expect(store.getSnapshot().slots['country-filtered']).toMatchObject({ activeKey: 'country?country=Pa%C3%ADs%2019', requestId: 20 });
    store.destroy();
  });

  it('una respuesta obsoleta no alimenta memoria; volver a una key exitosa no reconsulta', async () => {
    const { store, requests, client } = controlled();
    const a = store.applyCountry('A'); await Promise.resolve();
    const b = store.applyCountry('B'); await Promise.resolve();
    requests[1].resolve(2); await b;
    requests[0].resolve(99); await a;
    const again = store.applyCountry('A'); await Promise.resolve();
    expect(client).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().countryView?.kind).toBe('loading');
    requests[2].resolve(1); await again;
    await store.applyCountry('B');
    expect(client).toHaveBeenCalledTimes(3);
    expect(store.getSnapshot().countryView).toMatchObject({ result: { country: 'B', count: 2 } });
    expect(store.getSnapshot().blocks.DD1.view.kind).toBe('loading');
    store.destroy();
  });

  it('un finally viejo de la misma key no elimina la consulta nueva', async () => {
    const { store, requests, client } = controlled();
    const first = store.applyCountry('A'); await Promise.resolve();
    const other = store.applyCountry('B'); await Promise.resolve();
    const latest = store.applyCountry('A'); await Promise.resolve();
    requests[0].resolve(99); await first;
    const same = store.refreshResource({ r: 'country-filtered', country: 'A' });
    expect(same).toBe(latest);
    expect(client).toHaveBeenCalledTimes(3);
    requests[1].reject(new ApiError('server')); requests[2].resolve(3);
    await Promise.all([other, latest, same]);
    expect(store.getSnapshot().countryView).toMatchObject({ result: { count: 3 } });
    store.destroy();
  });

  it('no conserva datos de otro país; Todos limpia el slot y abortar la sesión vacía selección y resultados', async () => {
    const { store, requests, session } = controlled();
    const a = store.applyCountry('A'); await Promise.resolve(); requests[0].resolve(1); await a;
    const b = store.applyCountry('B'); await Promise.resolve(); requests[1].reject(new ApiError('network')); await b;
    expect(store.getSnapshot().countryView).toEqual({ kind: 'error', error: 'network', retryable: true });
    await store.applyCountry(null);
    expect(store.getSnapshot().countryView).toBeNull();
    const c = store.applyCountry(' São Tomé &%= '); await Promise.resolve();
    expect(requests[2].options.query).toEqual({ country: ' São Tomé &%= ' });
    session.abort();
    expect(requests[2].options.signal.aborted).toBe(true);
    requests[2].resolve(8); await c;
    expect(store.getSnapshot().filters.country).toBeNull();
    expect(store.getSnapshot().countryView).toBeNull();
    expect(store.getSnapshot().slots).toEqual({});
  });

  it('StrictMode comparte una consulta; habilitar sin adapter no permite consultar', async () => {
    const client = vi.fn<typeof requestProtected>().mockResolvedValue({ avg_age: 24 });
    const store = createDemoStore(scope, new AbortController().signal, { client, availability,
      resources: { 'age-average': { block: 'DD1', path: '/__test__/age', adapt: () => ({ metric: 'DD1', avgAge: 24 }) } } });
    function Probe() {
      useEffect(() => { void store.ensureLoaded('DD1'); void store.ensureLoaded('DD3'); }, []);
      return null;
    }
    render(<StrictMode><Probe /></StrictMode>);
    await waitFor(() => expect(store.getSnapshot().blocks.DD1.view.kind).toBe('ready'));
    expect(client).toHaveBeenCalledTimes(1);
    await store.applyCountry('Chile');
    expect(store.getSnapshot().filters.country).toBeNull();
    store.destroy();
  });
});
