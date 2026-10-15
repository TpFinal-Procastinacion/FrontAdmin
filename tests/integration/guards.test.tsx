import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it } from 'vitest';
import { renderApp } from './renderApp';

describe('Guards (US2.1, US2.7)', () => {
  beforeEach(() => sessionStorage.clear());

  it('sin sesión, URL directa → login sin contenido protegido', async () => {
    renderApp(['/']);
    expect(await screen.findByRole('heading', { name: 'Ingresar al panel' })).toBeInTheDocument();
    expect(screen.queryByText(/Hola,/)).not.toBeInTheDocument();
  });

  it('tras login vuelve a la ruta pedida (si el rol la permite)', async () => {
    const { router } = renderApp(['/administradores']); // handlers por defecto: SUPERADMIN
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Usuario'), 'root');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('heading', { name: 'Gestión de administradores' })).toBeInTheDocument();
    expect(router.state.location.pathname).toBe('/administradores');
  });

  it('login con sesión activa → redirige a /', async () => {
    const { router } = renderApp(['/login']);
    const user = userEvent.setup();
    await user.type(await screen.findByLabelText('Usuario'), 'root');
    await user.type(screen.getByLabelText('Contraseña'), 'secreto');
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('heading', { name: 'Hola, root' });
    await router.navigate('/login');
    expect(router.state.location.pathname).toBe('/');
  });
});
