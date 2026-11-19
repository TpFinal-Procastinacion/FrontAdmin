import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import * as destinations from '../../src/app/destinations';
import { routes } from '../../src/app/router';
import { SessionProvider } from '../../src/session/SessionProvider';
import { writeSession } from '../../src/session/storage';
import { meVariants } from '../msw/handlers';
import { server } from '../msw/server';
import { adminCalls } from '../msw/admins-handlers';


function renderAs(me: Parameters<typeof server.use>[0], path: string) {
  server.use(me);
  writeSession({
    v: 1,
    accessToken: 'tok-123',
    tokenType: 'bearer',
    expiresAt: Date.now() + 60 * 60 * 1000,
    timezone: 'America/Argentina/Buenos_Aires',
  });
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>,
  );
  return router;
}

describe('Navegación por rol (US3, FR-027, FR-028, SC-006)', () => {
  beforeEach(() => sessionStorage.clear());

  it('SUPERADMIN accede a Administradores', async () => {
    renderAs(meVariants.superadmin, '/');
    await screen.findByRole('heading', { name: 'Hola, root' });
    const entry = screen.getByRole('link', { name: 'Gestión de administradores' });
    await userEvent.setup().click(entry);
    expect(await screen.findByRole('heading', { name: 'Administradores' })).toBeInTheDocument();
  });

  it('US3.2 Admin no ve la entrada de gestión', async () => {
    renderAs(meVariants.admin, '/');
    await screen.findByRole('heading', { name: 'Hola, ana' });
    expect(screen.queryByRole('link', { name: 'Gestión de administradores' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Inicio' })).toBeInTheDocument();
  });

  it('US3.3 Admin por URL a /administradores → "No tenés permiso para esta sección"', async () => {
    const router = renderAs(meVariants.admin, '/administradores');
    expect(await screen.findByRole('alert')).toHaveTextContent('No tenés permiso para esta sección');
    expect(router.state.location.pathname).toBe('/acceso-denegado');
    expect(adminCalls).toEqual([]);
  });

  it('SUPERADMIN por URL ve gestión de cuentas', async () => {
    renderAs(meVariants.superadmin, '/administradores');
    expect(await screen.findByRole('heading', { name: 'Administradores' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nueva cuenta' })).toBeInTheDocument();
  });

  it('acceso denegado conserva la sesión y ofrece volver a Inicio', async () => {
    renderAs(meVariants.admin, '/administradores');
    await screen.findByRole('alert');
    expect(screen.getByRole('link', { name: 'Volver a Inicio' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });
  it('un destino futuro conserva un único texto y no ofrece un enlace', async () => {
    vi.spyOn(destinations, 'destinationsFor').mockReturnValue([{ id: 'perfil', label: 'Mi perfil', path: '/perfil', roles: ['Admin', 'SUPERADMIN'], available: false }]);
    renderAs(meVariants.superadmin, '/'); await screen.findByRole('heading', { name: 'Hola, root' });
    const entry = screen.getByText('Mi perfil (Próximamente)'); expect(entry).toHaveAttribute('aria-disabled', 'true'); expect(entry).not.toHaveAttribute('href'); expect(screen.queryByRole('link', { name: /Mi perfil/ })).not.toBeInTheDocument();
  });
});
