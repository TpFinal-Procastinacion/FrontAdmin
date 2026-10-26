import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { STORAGE_KEY } from '../../src/session/storage';
import { LOGIN_URL, loginOk, loginVariants } from '../msw/handlers';
import { server } from '../msw/server';
import { renderApp as renderFullApp } from './renderApp';

/** Rutas reales de la app, arrancando en /login sin sesión. */
function renderApp() {
  renderFullApp(['/login']);
}

async function fill(user: ReturnType<typeof userEvent.setup>, u = 'root', p = 'secreto') {
  await user.type(screen.getByLabelText('Usuario'), u);
  await user.type(screen.getByLabelText('Contraseña'), p);
}

describe('Login (US1)', () => {
  beforeEach(() => sessionStorage.clear());

  it('US1.1 éxito → /me → bienvenida', async () => {
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('heading', { name: 'Hola, root' })).toBeInTheDocument();
    expect(sessionStorage.getItem(STORAGE_KEY)).not.toMatch(/secreto/);
  });

  it('US1.2 401 → mensaje en el formulario, usuario conservado, contraseña vacía', async () => {
    server.use(loginVariants.unauthorized);
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Usuario o contraseña incorrectos');
    expect(screen.getByLabelText('Usuario')).toHaveValue('root');
    expect(screen.getByLabelText('Contraseña')).toHaveValue('');
  });

  it('US1.3 campos vacíos → error y foco en el primero vacío, sin request', async () => {
    const hit = vi.fn();
    server.use(http.post(LOGIN_URL, () => (hit(), HttpResponse.json({}))));
    const user = userEvent.setup();
    renderApp();
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(screen.getByLabelText('Usuario')).toHaveFocus();
    expect(screen.getByLabelText('Usuario')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Usuario')).toHaveAccessibleDescription('Error: Ingresá tu usuario');
    expect(screen.getByText(/Ingresá tu usuario/)).toBeInTheDocument();
    expect(hit).not.toHaveBeenCalled();
  });

  it('US1.4 doble envío = 1 request (SC-004)', async () => {
    const hit = vi.fn();
    server.use(http.post(LOGIN_URL, async () => {
      hit();
      await new Promise((r) => setTimeout(r, 50));
      return loginOk();
    }));
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    const button = screen.getByRole('button', { name: 'Ingresar' });
    await user.dblClick(button);
    await waitFor(() => expect(hit).toHaveBeenCalledTimes(1));
  });
  it('007: durante el envío informa progreso y deshabilita la acción', async () => {
    let release!: () => void; const pending = new Promise<void>(resolve => { release = resolve; });
    server.use(http.post(LOGIN_URL, async () => { await pending; return loginOk(); }));
    const user = userEvent.setup(); renderApp(); await fill(user); await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    try { const busy = await screen.findByRole('button', { name: 'Ingresando…' }); expect(busy).toBeDisabled(); expect(busy).toHaveAttribute('aria-busy', 'true'); }
    finally { release(); }
    await screen.findByRole('heading', { name: 'Hola, root' });
  });

  it('US1.5 error de red → mensaje de conexión', async () => {
    server.use(loginVariants.network);
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Sin conexión con el servidor');
  });

  it('US1.6 5xx → mensaje de servidor', async () => {
    server.use(loginVariants.server);
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/servidor tuvo un problema/);
  });

  it('T026 422 → mensaje de zona horaria', async () => {
    server.use(loginVariants.validation);
    const user = userEvent.setup();
    renderApp();
    await fill(user);
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu zona horaria no es compatible con el servidor');
  });

  it('US1.7 mostrar/ocultar contraseña con estado anunciado', async () => {
    const user = userEvent.setup();
    renderApp();
    const input = screen.getByLabelText('Contraseña');
    expect(input).toHaveAttribute('type', 'password');
    await user.click(screen.getByRole('button', { name: 'Mostrar contraseña' }));
    expect(input).toHaveAttribute('type', 'text');
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toHaveAttribute('aria-pressed', 'true');
  });
});
