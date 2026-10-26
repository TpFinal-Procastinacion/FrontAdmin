import { act, render, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { configureClient } from '../../src/api/client';
import { AnalyticsProvider } from '../../src/analytics/AnalyticsProvider';
import { DashboardPage } from '../../src/pages/DashboardPage';
import { SessionContext, type SessionContextValue } from '../../src/session/context';
import type { AuthenticatedSessionSnapshot } from '../../src/session/machine';
import { STORAGE_KEY } from '../../src/session/storage';
import { server } from '../msw/server';
import { ANALYTICS } from '../msw/analytics-handlers';
import { demoCalls, demoHandler } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((done) => { release = done; });
  return { promise, release };
}
const age = () => within(screen.getByRole('region', { name: 'Edad promedio' }));

describe('demografía y sesión 001', () => {
  afterEach(() => configureClient(null));

  it('no monta ni consulta demografía antes de autenticar', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Ingresar al panel' });
    expect(screen.queryByRole('region', { name: 'Demografía y dispositivos' })).not.toBeInTheDocument();
    expect(demoCalls).toEqual({});
  });

  it('dos 401 vigentes cierran una sola generación y eliminan todos los resultados', async () => {
    const barrier = gate(); let arrived = 0;
    for (const endpoint of ['age/average', 'gender']) {
      server.use(http.get(`${ANALYTICS}/${endpoint}`, async () => {
        if (++arrived === 2) barrier.release();
        await barrier.promise;
        return HttpResponse.json({ detail: 'internal_expired' }, { status: 401 });
      }));
    }
    seedSession(); const { probe } = renderApp();
    await screen.findByText('Tu sesión expiró. Ingresá nuevamente');
    expect(arrived).toBe(2);
    expect(probe.snapshot).toMatchObject({ status: 'anonymous', generation: 1 });
    expect(screen.getAllByText('Tu sesión expiró. Ingresá nuevamente')).toHaveLength(1);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([200, 401])('logout y respuesta tardía %s no contaminan el siguiente login', async (status) => {
    const pending = gate(); let hits = 0;
    server.use(http.get(`${ANALYTICS}/age/average`, async () => {
      if (++hits === 1) {
        await pending.promise;
        return HttpResponse.json(status === 200 ? { avg_age: 99 } : {}, { status });
      }
      return HttpResponse.json({ avg_age: 25 });
    }));
    seedSession(); renderApp();
    await screen.findByRole('region', { name: 'Edad promedio' });
    await waitFor(() => expect(hits).toBe(1));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Usuario'), 'root');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('region', { name: 'Edad promedio' });
    await age().findByText('25,0 años');
    await act(async () => { pending.release(); await pending.promise; });
    expect(age().queryByText('99,0 años')).not.toBeInTheDocument();
    expect(age().getByText('25,0 años')).toBeInTheDocument();
    expect(screen.queryByText('Tu sesión expiró. Ingresá nuevamente')).not.toBeInTheDocument();
  });

  it('vencimiento durante una consulta descarta la respuesta tardía', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const pending = gate(); let arrived = false;
    server.use(http.get(`${ANALYTICS}/age/average`, async () => {
      arrived = true; await pending.promise;
      return HttpResponse.json({ avg_age: 99 });
    }));
    seedSession(5000); renderApp();
    await screen.findByRole('region', { name: 'Edad promedio' });
    await waitFor(() => expect(arrived).toBe(true));
    await act(async () => { vi.advanceTimersByTime(6000); });
    await screen.findByText('Tu sesión expiró. Ingresá nuevamente');
    await act(async () => { pending.release(); await pending.promise; });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(screen.queryByText('99,0 años')).not.toBeInTheDocument();
  });

  it.each(['adminId', 'timezone', 'generation'] as const)('cambiar %s limpia inmediatamente el scope anterior', async (field) => {
    let snapshot: AuthenticatedSessionSnapshot = { status: 'authenticated', generation: 1, adminId: 1, timezone: 'UTC', rol: 'Admin', expiresAt: Date.now() + 60_000, sessionAbortSignal: new AbortController().signal };
    configureClient({ getToken: () => 'test', getExpiresAt: () => snapshot.expiresAt, getTimezone: () => snapshot.timezone, getGeneration: () => snapshot.generation, getSessionSignal: () => snapshot.sessionAbortSignal, onUnauthorized: vi.fn() });
    const context = (): SessionContextValue => ({ snapshot, profile: null, notice: null, loginError: null, rejection: null, login: async () => {}, retry: vi.fn(), logout: vi.fn(), expire: vi.fn(), applyProfile: () => 'discarded', endSession: vi.fn(), rejectProfile: vi.fn() });
    const tree = () => <SessionContext.Provider value={context()}><AnalyticsProvider><DashboardPage /></AnalyticsProvider></SessionContext.Provider>;
    const app = render(tree()); await age().findByText('24,0 años');
    const pending = gate();
    server.use(http.get(`${ANALYTICS}/age/average`, async () => { await pending.promise; return HttpResponse.json({ avg_age: 25 }); }));
    snapshot = { ...snapshot, [field]: field === 'timezone' ? 'Europe/Madrid' : 2 };
    app.rerender(tree());
    expect(age().queryByText('24,0 años')).not.toBeInTheDocument();
    pending.release(); await age().findByText('25,0 años');
  });

  it('recarga consulta de nuevo; storage solo conserva credencial y no usa IndexedDB', async () => {
    const indexed = { open: vi.fn(), deleteDatabase: vi.fn() };
    vi.stubGlobal('indexedDB', indexed);
    const writes = vi.spyOn(Storage.prototype, 'setItem');
    seedSession(); const first = renderApp();
    await screen.findByRole('region', { name: 'Edad promedio' }); await age().findByText('24,0 años');
    await within(screen.getByRole('region', { name: 'Género' })).findByRole('table');
    expect(writes.mock.calls.every(([key, value]) => key === STORAGE_KEY && !/avgAge|consultedAt|percentage|country/.test(value))).toBe(true);
    expect(Object.keys(sessionStorage)).toEqual([STORAGE_KEY]);
    expect(localStorage.length).toBe(0);
    expect(indexed.open).not.toHaveBeenCalled();
    expect(indexed.deleteDatabase).not.toHaveBeenCalled();
    first.unmount();
    server.use(demoHandler('age/average', { avg_age: 25 }, { delayMs: 100 }));
    renderApp(); await screen.findByRole('region', { name: 'Edad promedio' });
    expect(age().queryByText('24,0 años')).not.toBeInTheDocument();
    await age().findByText('25,0 años');
  });
});
