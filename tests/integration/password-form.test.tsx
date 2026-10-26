import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { profileCalls, profileHandler } from '../msw/profile-handlers';
async function open() { seedSession(); const app = renderApp(['/perfil']); await screen.findByLabelText('Email'); return app; }
function fill(current: string = crypto.randomUUID(), next: string = crypto.randomUUID(), confirm: string = next) {
  for (const [label, value] of [['Contraseña actual', current], ['Contraseña nueva', next], ['Confirmar contraseña nueva', confirm]]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
describe('005 US3: contraseña propia', () => {
  it('éxito confirmado cierra localmente y muestra el aviso correcto sin restaurar el formulario', async () => {
    const { probe, router } = await open(); fill();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await screen.findByText('Cambiaste tu contraseña. Ingresá nuevamente');
    expect(router.state.location.pathname).toBe('/login');
    expect(probe.snapshot?.status).toBe('anonymous'); expect(probe.profile).toBeNull(); expect(sessionStorage.length).toBe(0);
    expect(profileCalls.filter((call) => call.path === 'password')).toEqual([{ method: 'PATCH', path: 'password', keys: ['current_password', 'new_password'] }]);
    expect(screen.queryByText('Cerraste sesión')).not.toBeInTheDocument();
    await router.navigate(-1); expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument();
  });
  it.each(['missing', 'short', 'long', 'same', 'mismatch'])('rechazo local %s no envía', async (mode) => {
    await open(); const current = crypto.randomUUID(); const next = mode === 'short' ? 'x' : mode === 'long' ? '😀'.repeat(129) : mode === 'same' ? current : crypto.randomUUID();
    fill(mode === 'missing' ? '' : current, next, mode === 'mismatch' ? crypto.randomUUID() : next);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    expect(profileCalls.filter((call) => call.path === 'password')).toHaveLength(0);
    const form = screen.getByRole('form', { name: 'Cambiar contraseña propia' });
    expect(form.querySelector('[aria-invalid=true]')).toHaveFocus();
  });
  it.each([
    { status: 403, body: { detail: 'untrusted' }, message: 'La contraseña actual es incorrecta' },
    { status: 400, body: { detail: 'untrusted' }, message: 'Tu cuenta no permite cambiar la contraseña desde el panel' },
    { status: 422, body: { detail: 'untrusted' }, message: 'La contraseña nueva debe ser distinta de la actual' },
    { status: 422, body: { detail: [{ loc: ['body', 'current_password'], type: 'string_too_long', msg: 'untrusted', input: crypto.randomUUID() }] }, message: 'La contraseña actual no es válida' },
    { status: 422, body: { detail: [{ loc: ['body', 'new_password'], type: 'string_too_short', msg: 'untrusted', input: crypto.randomUUID() }] }, message: 'La contraseña nueva debe tener entre 8 y 128 caracteres' },
  ])('respuesta $status usa un mensaje fijo sin cerrar sesión', async ({ status, body, message }) => {
    server.use(profileHandler('patch', 'password', body, { status })); await open(); fill();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await screen.findByText(new RegExp(message));
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(screen.queryByText(/untrusted/)).not.toBeInTheDocument(); expect(screen.queryByText('No tenés permiso para esta acción')).not.toBeInTheDocument();
  });
  it.each(['network', 'server', 'invalidBody'] as const)('%s queda no confirmado, sin cierre, Verificar ni repetición automática', async (mode) => {
    server.use(profileHandler('patch', 'password', {}, { network: mode === 'network', status: mode === 'server' ? 503 : 200 }));
    await open(); fill(); await userEvent.setup().click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await screen.findByText(/No pudimos confirmar si tu contraseña/);
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Verificar' })).not.toBeInTheDocument();
    expect(profileCalls.filter((call) => call.path === 'password')).toHaveLength(1);
  });
  it('403 de contraseña no modifica el borrador de email y el envío tiene bloqueo propio', async () => {
    server.use(profileHandler('patch', 'password', {}, { status: 403, delayMs: 100 }));
    await open(); fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'draft@x.com' } }); fill();
    const form = screen.getByRole('form', { name: 'Cambiar contraseña propia' }); fireEvent.submit(form); fireEvent.submit(form);
    expect(within(form).getByRole('button', { name: 'Cambiando contraseña…' })).toBeDisabled();
    await screen.findByText(/La contraseña actual es incorrecta/);
    expect(screen.getByLabelText('Email')).toHaveValue('draft@x.com'); expect(screen.getByRole('button', { name: 'Guardar email' })).toBeEnabled();
    expect(profileCalls.filter((call) => call.path === 'password')).toHaveLength(1);
  });
  it('401 vigente limpia formularios y termina la sesión una sola vez', async () => {
    server.use(profileHandler('patch', 'password', {}, { status: 401 })); await open(); fill();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Cambiar contraseña' }));
    await screen.findByText('Tu sesión expiró. Ingresá nuevamente');
    expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument(); expect(sessionStorage.length).toBe(0);
  });
});
