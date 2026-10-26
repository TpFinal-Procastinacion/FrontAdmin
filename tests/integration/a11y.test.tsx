import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it } from 'vitest';
import { routes } from '../../src/app/router';
import { SessionProvider } from '../../src/session/SessionProvider';
import { writeSession } from '../../src/session/storage';
import { meVariants } from '../msw/handlers';
import { server } from '../msw/server';


function renderAt(path: string, me?: Parameters<typeof server.use>[0], withSession = true) {
  if (me) server.use(me);
  if (withSession) {
    writeSession({
      v: 1,
      accessToken: 'tok-123',
      tokenType: 'bearer',
      expiresAt: Date.now() + 60 * 60 * 1000,
      timezone: 'America/Argentina/Buenos_Aires',
    });
  }
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  return render(
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>,
  );
}

describe('Accesibilidad (US5, FR-031, SC-007)', () => {
  beforeEach(() => sessionStorage.clear());

  it('Login sin violaciones de axe', async () => {
    const { container } = renderAt('/login', undefined, false);
    await screen.findByRole('heading', { name: 'Ingresar al panel' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('Bienvenida sin violaciones de axe', async () => {
    const { container } = renderAt('/');
    await screen.findByRole('heading', { name: 'Hola, root' });
    expect(screen.getAllByRole('main')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'Saltar al contenido' })).toHaveAttribute('href', '#contenido');
    expect(await axe(container)).toHaveNoViolations();
  });

  it('Acceso denegado sin violaciones de axe', async () => {
    const { container } = renderAt('/administradores', meVariants.admin);
    await screen.findByRole('heading', { name: 'Acceso denegado' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('Error de sesión sin violaciones de axe', async () => {
    const { container } = renderAt('/', meVariants.network);
    await screen.findByRole('button', { name: 'Reintentar' });
    expect(await axe(container)).toHaveNoViolations();
  });

  it('Menú compacto: aria-expanded y Escape devuelve el foco a "Menú"', async () => {
    renderAt('/');
    await screen.findByRole('heading', { name: 'Hola, root' });
    const user = userEvent.setup();
    const menu = screen.getByRole('button', { name: 'Menú' });
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveAttribute('aria-controls', 'main-nav');

    await user.click(menu);
    expect(menu).toHaveAttribute('aria-expanded', 'true');

    await user.keyboard('{Escape}');
    expect(menu).toHaveAttribute('aria-expanded', 'false');
    expect(menu).toHaveFocus();
  });

  it('Navegar con el menú abierto lo cierra', async () => {
    renderAt('/');
    await screen.findByRole('heading', { name: 'Hola, root' });
    const user = userEvent.setup();
    const menu = screen.getByRole('button', { name: 'Menú' });
    await user.click(menu);
    await user.click(screen.getByRole('link', { name: 'Inicio' }));
    expect(menu).toHaveAttribute('aria-expanded', 'false');
  });
});

// El responsive (sin scroll horizontal desde 320 px, barra lateral >= 768 px) se verifica a mano:
// jsdom no calcula layout. Ver quickstart.md.
