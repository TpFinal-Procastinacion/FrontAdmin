// Redactado sin ejecutar: requiere vitest, RTL, user-event y msw (gate G-TEST).
import { act, screen } from '@testing-library/react';
import { http, HttpResponse } from 'msw';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY, writeSession } from '../../src/session/storage';
import { ME_URL, meVariants } from '../msw/handlers';
import { server } from '../msw/server';
import { renderRoutes } from './renderRoutes';

const EXPIRES_IN = 5 * 60 * 1000;

function seed() {
  writeSession({
    v: 1,
    accessToken: 'tok-123',
    tokenType: 'bearer',
    expiresAt: Date.now() + EXPIRES_IN,
    timezone: 'America/Argentina/Buenos_Aires',
  });
}

describe('Expiración y 401 (US2.3–US2.6, FR-016–FR-018, SC-003)', () => {
  beforeEach(() => {
    sessionStorage.clear();
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });
  afterEach(() => vi.useRealTimers());

  it('al llegar a expires_at cierra la sesión una sola vez, con un único aviso', async () => {
    seed();
    renderRoutes(['/']);
    await screen.findByRole('heading', { name: 'Hola, root' });

    await act(async () => {
      vi.advanceTimersByTime(EXPIRES_IN + 1000);
    });

    expect(await screen.findAllByRole('status')).toHaveLength(1);
    expect(screen.getByRole('status')).toHaveTextContent('Tu sesión expiró. Ingresá nuevamente');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('401 en /me durante la restauración → login con aviso', async () => {
    server.use(meVariants.unauthorized);
    seed();
    renderRoutes(['/']);
    expect(await screen.findByRole('status')).toHaveTextContent('Tu sesión expiró. Ingresá nuevamente');
  });

  it('401 concurrentes → un solo cierre y un solo mensaje', async () => {
    let hits = 0;
    server.use(
      http.get(ME_URL, () => {
        hits++;
        return HttpResponse.json({ detail: 'No autenticado o sesión expirada' }, { status: 401 });
      }),
    );
    seed();
    renderRoutes(['/']);
    await screen.findByRole('status');
    expect(screen.getAllByRole('status')).toHaveLength(1);
    expect(hits).toBe(1);
  });

  it('403 no cierra la sesión', async () => {
    server.use(http.get(ME_URL, () => HttpResponse.json({ detail: 'forbidden' }, { status: 403 })));
    seed();
    renderRoutes(['/']);
    // /me con 403 se trata como perfil no disponible (rechazo), no como expiración.
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo obtener tu perfil');
  });

  it('error de red no cierra la sesión (recoverableError)', async () => {
    server.use(meVariants.network);
    seed();
    renderRoutes(['/']);
    await screen.findByRole('button', { name: 'Reintentar' });
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull();
  });

  it('al volver a la pestaña con la sesión vencida la cierra (visibilitychange)', async () => {
    seed();
    renderRoutes(['/']);
    await screen.findByRole('heading', { name: 'Hola, root' });
    vi.setSystemTime(Date.now() + EXPIRES_IN + 1000); // timers detenidos en segundo plano
    await act(async () => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    expect(await screen.findByRole('status')).toHaveTextContent('Tu sesión expiró');
  });
});
