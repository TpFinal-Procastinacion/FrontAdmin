import { act, screen, waitFor } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { requestProtected } from '../../src/api/client';
import { STORAGE_KEY } from '../../src/session/storage';
import { BASE, ME_URL, meVariants } from '../msw/handlers';
import { server } from '../msw/server';
import { authenticatedSnapshot, renderApp, seedSession } from './renderApp';

const EXPIRES_IN = 5 * 60 * 1000;
const EXPIRY_NOTICE = 'Tu sesión expiró. Ingresá nuevamente';
const seed = () => seedSession(EXPIRES_IN);

describe('Expiración y 401 (US2.3–US2.6, FR-016–FR-018, SC-003)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it('al llegar a expires_at cierra la sesión una sola vez, con un único aviso', async () => {
    seed();
    renderApp(['/']);
    await screen.findByRole('heading', { name: 'Hola, root' });

    await act(async () => {
      vi.advanceTimersByTime(EXPIRES_IN + 1000);
    });

    expect(await screen.findByText(EXPIRY_NOTICE)).toBeInTheDocument();
    expect(screen.getAllByText(EXPIRY_NOTICE)).toHaveLength(1);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('401 en /me durante la restauración → login con aviso', async () => {
    server.use(meVariants.unauthorized);
    seed();
    renderApp(['/']);
    expect(await screen.findByText(EXPIRY_NOTICE)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Ingresar|Iniciar sesión/i })).toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('401 concurrentes → un solo cierre y un solo mensaje', async () => {
    const PROTECTED_URL = `${BASE}/api/admin/analiticas/prueba`;
    const CONCURRENT = 3;
    let arrived = 0;
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => (release = resolve));
    server.use(
      http.get(PROTECTED_URL, async () => {
        arrived++;
        if (arrived === CONCURRENT) release();
        await barrier; // las 3 requests están en vuelo a la vez antes de que responda cualquiera
        return HttpResponse.json({ detail: 'No autenticado o sesión expirada' }, { status: 401 });
      }),
    );
    seed();
    const { probe } = renderApp(['/']);
    await screen.findByRole('heading', { name: 'Hola, root' });
    const { generation } = authenticatedSnapshot(probe);

    const controller = new AbortController();
    const calls = Array.from({ length: CONCURRENT }, () =>
      requestProtected('/api/admin/analiticas/prueba', { signal: controller.signal, expectedGeneration: generation }),
    );
    const results = await Promise.allSettled(calls);

    expect(arrived).toBe(CONCURRENT);
    expect(results).toHaveLength(CONCURRENT);
    expect(results.every((r) => r.status === 'rejected')).toBe(true);
    expect(await screen.findByText(EXPIRY_NOTICE)).toBeInTheDocument();
    expect(screen.getAllByText(EXPIRY_NOTICE)).toHaveLength(1);
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(probe.snapshot?.status).toBe('anonymous');
    expect(probe.snapshot?.generation).toBe(generation + 1); // un único cierre
  });

  it('403 no cierra la sesión', async () => {
    server.use(http.get(ME_URL, () => HttpResponse.json({ detail: 'forbidden' }, { status: 403 })));
    seed();
    renderApp(['/']);
    // /me con 403 se trata como perfil no disponible (rechazo), no como expiración.
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo obtener tu perfil');
  });

  it('error de red no cierra la sesión (recoverableError)', async () => {
    server.use(meVariants.network);
    seed();
    renderApp(['/']);
    await screen.findByRole('button', { name: 'Reintentar' });
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('al volver a la pestaña con la sesión vencida la cierra (visibilitychange)', async () => {
    seed();
    renderApp(['/']);
    await screen.findByRole('heading', { name: 'Hola, root' });
    vi.setSystemTime(Date.now() + EXPIRES_IN + 1000); // timers detenidos en segundo plano
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByText(EXPIRY_NOTICE)).toBeInTheDocument();
    await waitFor(() => expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull());
  });
});
