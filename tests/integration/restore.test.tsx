// Redactado sin ejecutar: requiere vitest, RTL, user-event y msw (gate G-TEST).
import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, writeSession } from '../../src/session/storage';
import { meVariants } from '../msw/handlers';
import { server } from '../msw/server';
import { renderRoutes } from './renderRoutes';

const stored = (over: Record<string, unknown> = {}) => ({
  v: 1 as const,
  accessToken: 'tok-123',
  tokenType: 'bearer' as const,
  expiresAt: Date.now() + 60 * 60 * 1000,
  timezone: 'America/Argentina/Buenos_Aires',
  ...over,
});

describe('Restauración al recargar (US2.2, US2.8, FR-019a/b, Q5)', () => {
  beforeEach(() => sessionStorage.clear());

  it('sesión válida → indicador neutral y luego el área privada', async () => {
    writeSession(stored());
    renderRoutes(['/']);
    expect(screen.getByRole('status')).toHaveTextContent('Verificando sesión');
    expect(screen.queryByText(/Hola,/)).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Hola, root' })).toBeInTheDocument();
  });

  it('sesión vencida → login con aviso de expiración y clave borrada', async () => {
    writeSession(stored({ expiresAt: Date.now() - 1000 }));
    renderRoutes(['/']);
    expect(await screen.findByRole('status')).toHaveTextContent('Tu sesión expiró. Ingresá nuevamente');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('sesión corrupta → login sin aviso y clave borrada', async () => {
    sessionStorage.setItem(STORAGE_KEY, '{corrupto');
    renderRoutes(['/']);
    expect(await screen.findByRole('heading', { name: 'Ingresar al panel' })).toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it.each([
    ['red', meVariants.network],
    ['5xx', meVariants.server],
  ])('/me %s → error con Reintentar y Cerrar sesión, sin reintento automático', async (_n, handler) => {
    server.use(handler);
    writeSession(stored());
    renderRoutes(['/']);
    expect(await screen.findByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toBeNull(); // credencial conservada
  });

  it('Reintentar con /me recuperado entra al área privada', async () => {
    server.use(meVariants.network);
    writeSession(stored());
    renderRoutes(['/']);
    const user = userEvent.setup();
    await user.click(await screen.findByRole('button', { name: 'Reintentar' }));
    server.use(meVariants.superadmin);
    expect(await screen.findByRole('heading', { name: 'Hola, root' })).toBeInTheDocument();
  });
});
