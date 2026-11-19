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
import { ANALYTICS, analyticsCalls, analyticsHandler } from '../msw/analytics-handlers';
import { meVariants } from '../msw/handlers';
import { renderApp, seedSession } from './renderApp';

function gate() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => { release = resolve; });
  return { promise, release };
}
const registered = () => within(screen.getByRole('region', { name: 'Usuarios registrados' }));

describe('analíticas y contrato de sesión 001', () => {
  afterEach(() => configureClient(null));
  it('no muestra ni consulta métricas sin sesión', async () => {
    renderApp();
    await screen.findByRole('heading', { name: 'Ingresar al panel' });
    expect(screen.queryByRole('region', { name: 'Usuarios registrados' })).not.toBeInTheDocument();
    expect(analyticsCalls).toEqual({});
  });
  it.each(['Admin', 'SUPERADMIN'])('habilita la misma sección para %s', async (role) => {
    server.use(role === 'Admin' ? meVariants.admin : meVariants.superadmin);
    seedSession(); renderApp();
    await screen.findByRole('heading', { name: 'Actividad y uso' });
    expect(await registered().findByText('5')).toBeInTheDocument();
  });
  it('401 concurrentes limpian una sola generación y todos los resultados', async () => {
    const barrier = gate();
    let arrived = 0;
    for (const path of ['users/total', 'users/active']) {
      server.use(http.get(`${ANALYTICS}/${path}`, async () => {
        if (++arrived === 2) barrier.release();
        await barrier.promise;
        return HttpResponse.json({ detail: 'expired' }, { status: 401 });
      }));
    }
    seedSession(); const { probe } = renderApp();
    await screen.findByText('Tu sesión expiró. Ingresá nuevamente');
    expect(arrived).toBe(2);
    expect(screen.getAllByText('Tu sesión expiró. Ingresá nuevamente')).toHaveLength(1);
    expect(probe.snapshot).toMatchObject({ status: 'anonymous', generation: 1 });
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
  it('logout y respuesta tardía no recuperan datos; un nuevo login no hereda ese resultado', async () => {
    const pending = gate(); let hit = 0;
    server.use(http.get(`${ANALYTICS}/users/total`, async () => {
      if (++hit === 1) {
        await pending.promise;
        return HttpResponse.json({ total_users: 999 });
      }
      return HttpResponse.json({ total_users: 8 });
    }));
    seedSession(); renderApp();
    await screen.findByRole('heading', { name: 'Actividad y uso' });
    await waitFor(() => expect(hit).toBe(1));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    await user.type(screen.getByLabelText('Usuario'), 'root');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    expect(await registered().findByText('8')).toBeInTheDocument();
    await act(async () => { pending.release(); await pending.promise; });
    expect(registered().queryByText('999')).not.toBeInTheDocument();
    expect(registered().getByText('8')).toBeInTheDocument();
  });
  it('un 401 tardío del login anterior no cierra el nuevo', async () => {
    const pending = gate(); let hit = 0;
    server.use(http.get(`${ANALYTICS}/users/total`, async () => {
      if (++hit === 1) { await pending.promise; return HttpResponse.json({}, { status: 401 }); }
      return HttpResponse.json({ total_users: 8 });
    }));
    seedSession(); renderApp();
    await screen.findByRole('heading', { name: 'Actividad y uso' });
    await waitFor(() => expect(hit).toBe(1));
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await user.type(screen.getByLabelText('Usuario'), 'root');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    await registered().findByText('8');
    await act(async () => { pending.release(); await pending.promise; });
    expect(registered().getByText('8')).toBeInTheDocument();
    expect(screen.queryByText('Tu sesión expiró. Ingresá nuevamente')).not.toBeInTheDocument();
  });
  it('vencimiento borra las métricas visibles', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    seedSession(5000); renderApp();
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    await registered().findByText('5');
    await act(async () => { vi.advanceTimersByTime(6000); });
    expect(await screen.findByText('Tu sesión expiró. Ingresá nuevamente')).toBeInTheDocument();
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
  });
  it('recargar conserva solo la credencial; no recupera analíticas de storage', async () => {
    seedSession(); const previous = renderApp();
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    await registered().findByText('5');
    expect(Object.keys(sessionStorage)).toEqual([STORAGE_KEY]);
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toContain('totalUsers');
    expect(localStorage.length).toBe(0);
    previous.unmount();
    const pending = gate();
    server.use(http.get(`${ANALYTICS}/users/total`, async () => { await pending.promise; return HttpResponse.json({ total_users: 9 }); }));
    renderApp();
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    expect(registered().queryByText('5')).not.toBeInTheDocument();
    expect(registered().getByRole('status')).toHaveTextContent('Consultando');
    pending.release();
    expect(await registered().findByText('9')).toBeInTheDocument();
  });
  it.each(['adminId', 'timezone', 'generation'] as const)('un cambio de %s no renderiza resultados del scope anterior', async (field) => {
    let snapshot: AuthenticatedSessionSnapshot = { status: 'authenticated', generation: 1, adminId: 1, timezone: 'America/Argentina/Buenos_Aires', rol: 'Admin', expiresAt: Date.now() + 60_000, sessionAbortSignal: new AbortController().signal };
    configureClient({ getToken: () => 'test-token', getExpiresAt: () => snapshot.expiresAt, getTimezone: () => snapshot.timezone, getGeneration: () => snapshot.generation, getSessionSignal: () => snapshot.sessionAbortSignal, onUnauthorized: vi.fn() });
    const context = (): SessionContextValue => ({ snapshot, profile: null, notice: null, loginError: null, rejection: null, login: async () => {}, retry: vi.fn(), logout: vi.fn(), expire: vi.fn(), applyProfile: () => 'discarded', endSession: vi.fn(), rejectProfile: vi.fn() });
    const tree = () => <SessionContext.Provider value={context()}><AnalyticsProvider><DashboardPage /></AnalyticsProvider></SessionContext.Provider>;
    const app = render(tree());
    await registered().findByText('5');
    const pending = gate();
    server.use(http.get(`${ANALYTICS}/users/total`, async () => { await pending.promise; return HttpResponse.json({ total_users: 7 }); }));
    snapshot = { ...snapshot, [field]: field === 'timezone' ? 'Europe/Madrid' : 2 };
    app.rerender(tree());
    expect(registered().queryByText('5')).not.toBeInTheDocument();
    pending.release();
    expect(await registered().findByText('7')).toBeInTheDocument();
  });
  it('403 en analíticas informa el permiso y conserva sesión', async () => {
    server.use(analyticsHandler('users/total', { detail: 'forbidden' }, 403));
    seedSession(); renderApp();
    expect(await screen.findByText('No tenés permiso para esta acción')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });
  it('auditoría simulada: endpoints habilitados, sin analíticas persistidas ni credenciales en consola', async () => {
    const storageWrites = vi.spyOn(Storage.prototype, 'setItem');
    const logs = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
    seedSession(); renderApp();
    await within(await screen.findByRole('region', { name: 'Top 5 de apps' })).findByRole('table');
    await registered().findByText('5');
    expect(Object.keys(analyticsCalls).sort()).toEqual(['apps/top5', 'events/summary', 'registration-period', 'screen-time/age-range', 'users/active', 'users/total']);
    expect(Object.keys(sessionStorage)).toEqual([STORAGE_KEY]);
    expect(localStorage.length).toBe(0);
    expect(storageWrites.mock.calls.every(([key, value]) => key === STORAGE_KEY && !/totalUsers|activeUsers|avgMinutes|successfulByKey/.test(value))).toBe(true);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(sessionStorage.length).toBe(0);
    expect(screen.queryByRole('region')).not.toBeInTheDocument();
    for (const log of logs) expect(JSON.stringify(log.mock.calls)).not.toMatch(/tok-123|secreto/);
  });
});
