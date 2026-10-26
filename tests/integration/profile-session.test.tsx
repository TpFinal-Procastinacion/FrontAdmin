import { act, fireEvent, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { ME_URL, adminBody } from '../msw/handlers';
import { profileHandler } from '../msw/profile-handlers';
const gate = () => { let release!: () => void; const promise = new Promise<void>((done) => { release = done; }); return { promise, release }; };
async function open() { seedSession(); const app = renderApp(['/perfil']); await screen.findByLabelText('Email'); return app; }
function submitEmail(value = 'new@x.com') { fireEvent.change(screen.getByLabelText('Email'), { target: { value } }); fireEvent.submit(screen.getByRole('form', { name: 'Modificar email' })); }
function submitPassword() {
  const next = crypto.randomUUID();
  for (const [label, value] of [['Contraseña actual', crypto.randomUUID()], ['Contraseña nueva', next], ['Confirmar contraseña nueva', next]]) fireEvent.change(screen.getByLabelText(label), { target: { value } });
  fireEvent.submit(screen.getByRole('form', { name: 'Cambiar contraseña propia' }));
}
describe('005 US4: identidad, salida y respuestas tardías', () => {
  it('email confirmado al abandonar actualiza el perfil compartido sin mensajes fuera de la pantalla', async () => {
    const pending = gate(); let arrived = false;
    server.use(http.patch(ME_URL, async () => { arrived = true; await pending.promise; return HttpResponse.json(adminBody({ email: 'new@x.com' })); }));
    const { probe } = await open(); submitEmail(); await waitFor(() => expect(arrived).toBe(true));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Inicio' }));
    pending.release(); await waitFor(() => expect(probe.profile?.email).toBe('new@x.com'));
    expect(screen.queryByText('Email actualizado')).not.toBeInTheDocument();
  });
  it('contraseña confirmada al abandonar también cierra localmente la sesión vigente', async () => {
    const pending = gate(); let arrived = false;
    server.use(http.patch(`${ME_URL}/password`, async () => { arrived = true; await pending.promise; return HttpResponse.json({ updated: 'root' }); }));
    await open(); submitPassword(); await waitFor(() => expect(arrived).toBe(true));
    await userEvent.setup().click(screen.getByRole('link', { name: 'Inicio' }));
    pending.release(); await screen.findByText('Cambiaste tu contraseña. Ingresá nuevamente');
  });
  it('una consulta solapada con guardar no revierte el resultado confirmado ni deja la lectura bloqueada', async () => {
    const { probe } = await open(); const pending = gate(); let arrived = false;
    server.use(http.get(ME_URL, async () => { arrived = true; await pending.promise; return HttpResponse.json(adminBody({ email: 'old@x.com' })); }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar perfil' }));
    await waitFor(() => expect(arrived).toBe(true)); submitEmail();
    await screen.findByText('Email actualizado');
    await act(async () => { pending.release(); await pending.promise; });
    expect(probe.profile?.email).toBe('new@x.com'); expect(screen.getByLabelText('Email')).toHaveValue('new@x.com');
    expect(screen.getByRole('button', { name: 'Actualizar perfil' })).toBeEnabled();
  });
  it('un refresco no pisa el borrador y su fallo no cambia un éxito de guardado', async () => {
    await open(); submitEmail(); await screen.findByText('Email actualizado');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'draft@x.com' } });
    server.use(profileHandler('get', 'profile', adminBody({ email: 'external@x.com' })));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar perfil' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Actualizar perfil' })).toBeEnabled());
    expect(screen.getByLabelText('Email')).toHaveValue('draft@x.com');
    submitEmail(); await screen.findByText('Email actualizado');
    server.use(profileHandler('get', 'profile', {}, { status: 500 }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar perfil' }));
    await screen.findByText('No se pudo consultar tu perfil. Intentá de nuevo más tarde');
    expect(screen.getByText('Email actualizado')).toBeInTheDocument();
  });
  it('20 escrituras pendientes de una sesión anterior no modifican el siguiente login', async () => {
    const pending = gate(); let arrived = 0;
    server.use(http.patch(ME_URL, async () => { arrived++; await pending.promise; return HttpResponse.json(adminBody({ email: 'obsolete@x.com' })); }));
    const { router, probe } = await open();
    for (let index = 0; index < 20; index++) {
      submitEmail(`draft${index}@x.com`);
      await waitFor(() => expect(arrived).toBe(index + 1));
      await act(async () => { await router.navigate('/'); });
      await screen.findByRole('heading', { name: 'Hola, root' });
      await act(async () => { await router.navigate('/perfil'); });
      await screen.findByLabelText('Email');
    }
    const user = userEvent.setup(); await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await user.type(screen.getByLabelText('Usuario'), 'root'); await user.type(screen.getByLabelText('Contraseña'), crypto.randomUUID());
    await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('heading', { name: 'Hola, root' });
    await act(async () => { pending.release(); await pending.promise; });
    expect(probe.profile?.email).toBe('root@example.com'); expect(screen.queryByText('Email actualizado')).not.toBeInTheDocument();
  }, 15_000);
});
