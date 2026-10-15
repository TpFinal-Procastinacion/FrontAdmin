// Redactado sin ejecutar: requiere vitest, RTL, user-event y msw (gate G-TEST).
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../src/app/router';
import { requestProtected } from '../../src/api/client';
import { SessionProvider } from '../../src/session/SessionProvider';
import { STORAGE_KEY, writeSession } from '../../src/session/storage';
import { useSession } from '../../src/session/useSession';
import { server } from '../msw/server';

vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000');

function seed(expiresIn = 60 * 60 * 1000) {
  writeSession({
    v: 1,
    accessToken: 'tok-123',
    tokenType: 'bearer',
    expiresAt: Date.now() + expiresIn,
    timezone: 'America/Argentina/Buenos_Aires',
  });
}

function renderApp(path = '/') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>,
  );
  return router;
}

describe('Cerrar sesión (US4, FR-024–FR-026, FR-019c, SC-008)', () => {
  beforeEach(() => sessionStorage.clear());

  it('US4.1 limpia el storage y muestra "Cerraste sesión" en el login', async () => {
    seed();
    const router = renderApp();
    await screen.findByRole('heading', { name: 'Hola, root' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Cerraste sesión');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(router.state.location.pathname).toBe('/login');
  });

  it('US4.2 Atrás tras logout no muestra contenido protegido', async () => {
    seed();
    const router = renderApp();
    await screen.findByRole('heading', { name: 'Hola, root' });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await screen.findByRole('heading', { name: 'Ingresar al panel' });
    await act(async () => {
      await router.navigate(-1);
    });
    expect(screen.queryByText(/Hola,/)).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Ingresar al panel' })).toBeInTheDocument();
  });

  it('US4.3 Atrás tras vencimiento no muestra contenido protegido', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      seed(5000);
      const router = renderApp();
      await screen.findByRole('heading', { name: 'Hola, root' });
      await act(async () => {
        vi.advanceTimersByTime(6000);
      });
      await screen.findByRole('heading', { name: 'Ingresar al panel' });
      await act(async () => {
        await router.navigate(-1);
      });
      expect(screen.queryByText(/Hola,/)).not.toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it('US4.4 respuesta tardía de una consulta protegida tras logout se ignora', async () => {
    let release!: () => void;
    const gate = new Promise<void>((r) => (release = r));
    server.use(
      http.get('http://localhost:8000/api/admin/slow', async () => {
        await gate;
        return HttpResponse.json({ ok: true });
      }),
    );
    seed();

    let snapshot: ReturnType<typeof useSession>['snapshot'] | undefined;
    function Probe() {
      snapshot = useSession().snapshot;
      return null;
    }
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(
      <SessionProvider>
        <Probe />
        <RouterProvider router={router} />
      </SessionProvider>,
    );
    await screen.findByRole('heading', { name: 'Hola, root' });
    if (snapshot?.status !== 'authenticated') throw new Error('se esperaba sesión autenticada');

    const pending = requestProtected('/api/admin/slow', {
      signal: new AbortController().signal,
      expectedGeneration: snapshot.generation,
    });
    const outcome = expect(pending).rejects.toMatchObject({ kind: 'aborted' });

    await userEvent.setup().click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await act(async () => {
      release();
    });
    await outcome;
    expect(screen.queryByText(/Hola,/)).not.toBeInTheDocument();
  });

  it('FR-026 no promete revocación en el servidor', async () => {
    seed();
    renderApp();
    await screen.findByRole('heading', { name: 'Hola, root' });
    expect(screen.queryByText(/revoc/i)).not.toBeInTheDocument();
  });
});
