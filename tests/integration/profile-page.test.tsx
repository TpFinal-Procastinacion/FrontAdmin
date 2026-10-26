import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { adminBody } from '../msw/handlers';
import { profileCalls, profileHandler } from '../msw/profile-handlers';
describe('005 US1: perfil propio', () => {
  it('al abrir desde el dashboard hace una consulta nueva y ninguna escritura', async () => {
    seedSession(); renderApp(); await screen.findByRole('heading', { name: 'Hola, root' });
    server.use(profileHandler('get', 'profile', adminBody()));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Mi perfil' }));
    await screen.findByLabelText('Email');
    expect(profileCalls).toEqual([{ method: 'GET', path: 'profile', keys: [] }]);
  });
  it.each(['Admin', 'SUPERADMIN'])('%s accede y consulta su cuenta', async (rol) => {
    server.use(profileHandler('get', 'profile', adminBody({ rol })));
    seedSession(); renderApp(['/perfil']); expect(await screen.findByLabelText('Email')).toBeInTheDocument();
  });
  it.each([
    { body: adminBody({ rol: 'admin' }), status: 200, message: 'No se pudo obtener tu perfil de administrador' },
    { body: adminBody({ is_active: false }), status: 200, message: 'Tu cuenta está desactivada' },
    { body: {}, status: 404, message: 'No se pudo obtener tu perfil de administrador' },
    { body: {}, status: 401, message: 'Tu sesión expiró. Ingresá nuevamente' },
  ])('perfil rechazado durante una sesión autenticada sigue las reglas de 001: $status', async ({ body, status, message }) => {
    seedSession(); renderApp(); await screen.findByRole('heading', { name: 'Hola, root' });
    server.use(profileHandler('get', 'profile', body, { status }));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Mi perfil' }));
    await screen.findByText(message); expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    expect(sessionStorage.length).toBe(0);
  });
  it.each(['network', 'server'])('la carga inicial falla por %s sin mostrar formularios y permite Reintentar', async (kind) => {
    seedSession(); renderApp(); await screen.findByRole('heading', { name: 'Hola, root' });
    server.use(profileHandler('get', 'profile', {}, { network: kind === 'network', status: 503 }));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Mi perfil' }));
    await screen.findByRole('button', { name: 'Reintentar' }); expect(screen.queryByLabelText('Email')).not.toBeInTheDocument();
    server.use(profileHandler('get', 'profile', adminBody()));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Reintentar' })); expect(await screen.findByLabelText('Email')).toBeInTheDocument();
  });
  it('carga /perfil y muestra solo usuario, email y rol con formularios separados', async () => {
    seedSession(); renderApp(['/perfil']);
    await screen.findByRole('heading', { name: 'Mi perfil' });
    expect(await screen.findByLabelText('Email')).toHaveValue('root@example.com');
    expect(screen.getByRole('link', { name: 'Mi perfil' })).toHaveAttribute('href', '/perfil');
    const summary = screen.getByRole('region', { name: 'Datos de la cuenta' });
    expect(within(summary).getByText('root')).toBeInTheDocument();
    expect(within(summary).queryByRole('textbox')).not.toBeInTheDocument();
    expect(summary.textContent).not.toMatch(/admin_id|created_|is_active|tok-123/);
  });
  it('email null se muestra vacío sin valor inventado', async () => {
    server.use(profileHandler('get', 'profile', adminBody({ email: null })));
    seedSession(); renderApp(['/perfil']);
    expect(await screen.findByLabelText('Email')).toHaveValue('');
    expect(screen.getByText('Sin email registrado')).toBeInTheDocument();
  });
  it('sin sesión conserva el retorno a /perfil al ingresar', async () => {
    renderApp(['/perfil']);
    await screen.findByRole('heading', { name: 'Ingresar al panel' });
    const user = userEvent.setup();
    await user.type(screen.getByLabelText('Usuario'), 'root'); await user.type(screen.getByLabelText('Contraseña'), crypto.randomUUID());
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    expect(await screen.findByLabelText('Email')).toBeInTheDocument();
  });
});
