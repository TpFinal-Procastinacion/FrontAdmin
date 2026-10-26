import { fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { adminBody } from '../msw/handlers';
import { profileCalls, profileHandler } from '../msw/profile-handlers';
async function open() { seedSession(); const app = renderApp(['/perfil']); await screen.findByLabelText('Email'); return app; }
const write = (value: string) => fireEvent.change(screen.getByLabelText('Email'), { target: { value } });
describe('005 US2: email independiente', () => {
  it('solo guarda cambios válidos y recortados; confirma con el perfil compartido', async () => {
    const { probe } = await open();
    expect(screen.getByRole('button', { name: 'Guardar email' })).toBeDisabled();
    write('  root@example.com '); expect(screen.getByRole('button', { name: 'Guardar email' })).toBeDisabled();
    write('  Ana@estudio.com.ar '); expect(screen.getByText('Hay cambios sin guardar')).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Guardar email' }));
    await screen.findByText('Email actualizado');
    expect(screen.getByLabelText('Email')).toHaveValue('Ana@estudio.com.ar');
    expect(profileCalls.filter((call) => call.method === 'PATCH')).toEqual([{ method: 'PATCH', path: 'profile', keys: ['email'], email: 'Ana@estudio.com.ar' }]);
    expect(probe.profile?.email).toBe('Ana@estudio.com.ar');
    expect(sessionStorage.getItem('frontadmin.session.v1')).not.toContain('Ana@');
  });
  it.each(['', ' ', 'ana', 'ana@', 'a na@mail.com', `${'a'.repeat(250)}@x.com`])('rechaza %j sin consultar y enfoca el campo', async (value) => {
    await open(); write(value); await userEvent.setup().click(screen.getByRole('button', { name: 'Guardar email' }));
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Email')).toHaveFocus();
    expect(profileCalls.filter((call) => call.method === 'PATCH')).toHaveLength(0);
  });
  it.each([[409, 'Ese email ya está en uso'], [400, 'Tu cuenta no se puede modificar desde el panel'], [422, 'No se pudo guardar el email'], [403, 'No se pudo guardar el email']])('trata %i con texto fijo', async (status, message) => {
    server.use(profileHandler('patch', 'profile', { detail: 'not-for-display' }, { status: Number(status) }));
    await open(); write('new@x.com'); await userEvent.setup().click(screen.getByRole('button', { name: 'Guardar email' }));
    await screen.findByText(new RegExp(String(message)));
    expect(screen.getByLabelText('Email')).toHaveValue('new@x.com'); expect(screen.queryByText('not-for-display')).not.toBeInTheDocument();
  });
  it.each(['network', 'server', 'invalidBody'] as const)('ante %s no afirma éxito ni repite; Verificar solo consulta y conserva el borrador', async (failure) => {
    await open();
    server.use(profileHandler('patch', 'profile', {}, { network: failure === 'network', status: failure === 'server' ? 503 : 200 }));
    write('new@x.com'); await userEvent.setup().click(screen.getByRole('button', { name: 'Guardar email' }));
    await screen.findByText(/No pudimos confirmar si tu email/);
    expect(screen.queryByText('Email actualizado')).not.toBeInTheDocument();
    server.use(profileHandler('get', 'profile', adminBody({ email: 'new@x.com' })));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Verificar' }));
    await screen.findByText('El email figura aplicado');
    expect(screen.getByLabelText('Email')).toHaveValue('new@x.com');
    expect(profileCalls.filter((call) => call.method === 'PATCH')).toHaveLength(1);
  });
  it('doble envío mantiene una sola solicitud y no muestra éxito anticipado', async () => {
    await open(); server.use(profileHandler('patch', 'profile', adminBody({ email: 'new@x.com' }), { delayMs: 150 }));
    write('new@x.com'); const button = screen.getByRole('button', { name: 'Guardar email' });
    fireEvent.click(button); fireEvent.submit(button.closest('form')!);
    expect(screen.queryByText('Email actualizado')).not.toBeInTheDocument();
    await screen.findByText('Email actualizado');
    await waitFor(() => expect(profileCalls.filter((call) => call.method === 'PATCH')).toHaveLength(1));
  });
});
