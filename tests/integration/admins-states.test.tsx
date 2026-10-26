import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { http, HttpResponse } from 'msw';
import { seedSession, renderApp } from './renderApp';
import { server } from '../msw/server';
import { adminCalls } from '../msw/admins-handlers';
const base = 'http://localhost:8000/api/admin/admins';
const row = (username = 'ana', extra = {}) => ({ admin_id: 2, username, email: 'a@example.test', rol: 'Admin', is_active: true, ...extra });
const gate = () => { let release!: () => void; const promise = new Promise<void>(done => { release = done; }); return { release, promise }; };
async function start() { seedSession(); const app = renderApp(['/administradores']); await screen.findByRole('button', { name: 'Gestionar ana' }); return { ...app, user: userEvent.setup() }; }
describe('006: estados y limpieza con servidor simulado', () => {
  it.each([[], [row('ana', { rol: 'Otro' })], [row(), row()], [row('ana', { is_active: 'sí' })]].map(data => ({ data })))('lista anómala sin filas parciales %j', async ({ data }) => {
    server.use(http.get(base, () => HttpResponse.json(data))); seedSession(); renderApp(['/administradores']);
    await screen.findByText(data.length ? 'No se pudo interpretar la lista de cuentas' : 'No hay cuentas para mostrar'); expect(screen.queryByRole('button', { name: /Gestionar/ })).not.toBeInTheDocument();
  });
  it('detalle codificado, error no bloqueante, reintento y baseline fresco sin pisar borrador', async () => {
    server.use(http.get(base, () => HttpResponse.json([row('José uno')])));
    seedSession(); renderApp(['/administradores']); const user = userEvent.setup();
    server.use(http.get(`${base}/:username`, () => HttpResponse.json({}, { status: 500 })));
    await user.click(await screen.findByRole('button', { name: 'Gestionar José uno' })); await screen.findByRole('button', { name: 'Reintentar consulta' });
    expect(screen.getByRole('button', { name: 'Guardar cambios' })).toBeEnabled();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'draft@example.test' } });
    let encoded = '';
    server.use(http.get(`${base}/:username`, ({ request }) => { encoded = new URL(request.url).pathname; return HttpResponse.json(row('José uno', { email: 'fresh@example.test' })); }));
    await user.click(screen.getByRole('button', { name: 'Reintentar consulta' })); await screen.findByText('fresh@example.test');
    expect(encoded).toBe('/api/admin/admins/Jos%C3%A9%20uno'); expect(screen.getByLabelText('Email')).toHaveValue('draft@example.test');
  });
  it('una respuesta tardía de otra cuenta no reemplaza el panel vigente', async () => {
    const pending = gate(); let arrived = false;
    const { user } = await start();
    server.use(http.get(`${base}/ana`, async () => { arrived = true; await pending.promise; return HttpResponse.json(row('ana', { email: 'obsolete@example.test' })); }));
    await user.click(screen.getByRole('button', { name: 'Gestionar ana' })); await waitFor(() => expect(arrived).toBe(true));
    await user.click(screen.getByRole('button', { name: 'Gestionar sin-email' }));
    await act(async () => { pending.release(); await pending.promise; });
    expect(screen.getByRole('heading', { name: 'sin-email', level: 2 })).toBeInTheDocument(); expect(screen.queryByText('obsolete@example.test')).not.toBeInTheDocument();
  });
  it('reset incierto no ofrece comprobar ni repite y cerrar elimina los secretos', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    server.use(http.patch(`${base}/ana`, () => HttpResponse.json({}, { status: 500 })));
    await user.click(screen.getByRole('button', { name: 'Restablecer contraseña…' })); let dialog = screen.getByRole('dialog');
    for (const label of ['Contraseña nueva', 'Confirmar contraseña nueva']) fireEvent.change(within(dialog).getByLabelText(label, { exact: true }), { target: { value: 'ficticia-reset' } });
    await user.click(within(dialog).getByRole('button', { name: 'Restablecer contraseña' })); await within(dialog).findByText(/No pudimos confirmar el restablecimiento/);
    expect(screen.queryByRole('button', { name: 'Comprobar' })).not.toBeInTheDocument(); expect(within(dialog).getByLabelText('Contraseña nueva', { exact: true })).toHaveValue('ficticia-reset');
    await user.click(within(dialog).getByRole('button', { name: 'Cancelar' })); await user.click(screen.getByRole('button', { name: 'Restablecer contraseña…' })); dialog = screen.getByRole('dialog');
    expect(within(dialog).getByLabelText('Contraseña nueva', { exact: true })).toHaveValue(''); expect(within(dialog).getByLabelText('Contraseña nueva', { exact: true })).toHaveAttribute('type', 'password');
  });
  it('doble envío y cierre bloqueados mientras elimina', async () => {
    const pending = gate(); let calls = 0;
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    server.use(http.delete(`${base}/ana`, async () => { calls++; await pending.promise; return HttpResponse.json({ deleted: 'ana' }); }));
    await user.click(screen.getByRole('button', { name: 'Eliminar…' })); const dialog = screen.getByRole('alertdialog');
    const button = within(dialog).getByRole('button', { name: 'Eliminar' }); await user.dblClick(button); await waitFor(() => expect(calls).toBe(1));
    await user.keyboard('{Escape}'); expect(screen.getByRole('alertdialog')).toBeInTheDocument(); expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toBeDisabled();
    await act(async () => { pending.release(); await pending.promise; }); await screen.findByText('Administrador eliminado');
  });
  it('un 422 no refleja su input, no persiste contraseñas ni navega', async () => {
    const { user, router } = await start(); const secret = crypto.randomUUID();
    const setLocal = vi.spyOn(Storage.prototype, 'setItem'); const history = vi.spyOn(window.history, 'pushState');
    server.use(http.post(base, () => HttpResponse.json({ detail: [{ loc: ['body', 'password'], type: 'string_too_long', input: secret, msg: secret, ctx: { secret } }] }, { status: 422 })));
    await user.click(screen.getByRole('button', { name: 'Nueva cuenta' }));
    fireEvent.change(screen.getByLabelText('Usuario'), { target: { value: 'nueva' } }); for (const label of ['Contraseña nueva', 'Confirmar contraseña nueva']) fireEvent.change(screen.getByLabelText(label, { exact: true }), { target: { value: secret } });
    fireEvent.submit(screen.getByRole('form', { name: 'Crear cuenta' })); await screen.findByText(/Revisá la contraseña: usá entre/);
    expect(document.body.textContent).not.toContain(secret); expect(JSON.stringify(setLocal.mock.calls)).not.toContain(secret); expect(JSON.stringify(history.mock.calls)).not.toContain(secret); expect(router.state.location.pathname).toBe('/administradores');
    await user.click(screen.getByRole('button', { name: 'Cerrar panel' })); await user.click(screen.getByRole('button', { name: 'Nueva cuenta' })); expect(screen.getByLabelText('Contraseña nueva', { exact: true })).toHaveValue('');
  });
  it('salir durante una escritura no cancela ni publica mensajes y volver consulta de nuevo', async () => {
    const pending = gate(); let signal: AbortSignal | undefined;
    const { user, router } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    server.use(http.patch(`${base}/ana`, async ({ request }) => { signal = request.signal; await pending.promise; return HttpResponse.json(row('ana', { email: 'changed@example.test' })); }));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'changed@example.test' } }); fireEvent.submit(screen.getByRole('form', { name: 'Editar ana' })); await waitFor(() => expect(signal).toBeDefined());
    await user.click(screen.getByRole('link', { name: 'Inicio' })); expect(signal?.aborted).toBe(false);
    await act(async () => { pending.release(); await pending.promise; }); expect(screen.queryByText('Cambios guardados')).not.toBeInTheDocument();
    const before = adminCalls.filter(c => c.method === 'GET' && c.path.endsWith('/admins')).length;
    await act(async () => { await router.navigate('/administradores'); }); await screen.findByRole('button', { name: 'Gestionar ana' });
    expect(adminCalls.filter(c => c.method === 'GET' && c.path.endsWith('/admins')).length).toBe(before + 1);
  });
  it('logout limpia el formulario y un 401 vigente no muestra éxito ni incierto', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    server.use(http.patch(`${base}/ana`, () => HttpResponse.json({}, { status: 401 })));
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'changed@example.test' } }); fireEvent.submit(screen.getByRole('form', { name: 'Editar ana' }));
    await screen.findByRole('heading', { name: 'Ingresar al panel' }); expect(screen.queryByText('Cambios guardados')).not.toBeInTheDocument(); expect(screen.queryByText(/No pudimos confirmar/)).not.toBeInTheDocument();
  });
  it('20 escrituras intercaladas con navegación y logout/login no contaminan la sesión nueva', async () => {
    const pending = gate(); let calls = 0;
    server.use(http.patch(`${base}/ana`, async () => { calls++; await pending.promise; return HttpResponse.json(row('ana', { email: 'obsolete@example.test' })); }));
    const { router, user, probe } = await start();
    for (let index = 0; index < 20; index++) {
      await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
      fireEvent.change(screen.getByLabelText('Email'), { target: { value: `draft${index}@example.test` } }); fireEvent.submit(screen.getByRole('form', { name: 'Editar ana' }));
      await waitFor(() => expect(calls).toBe(index + 1));
      await act(async () => { await router.navigate('/'); }); await screen.findByRole('heading', { name: 'Hola, root' });
      await act(async () => { await router.navigate('/administradores'); }); await screen.findByRole('button', { name: 'Gestionar ana' });
    }
    await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    await user.type(await screen.findByLabelText('Usuario'), 'root'); await user.type(screen.getByLabelText('Contraseña'), crypto.randomUUID()); await user.click(screen.getByRole('button', { name: 'Ingresar' }));
    await screen.findByRole('heading', { name: 'Hola, root' }); await act(async () => { pending.release(); await pending.promise; });
    await act(async () => { await router.navigate('/administradores'); }); await screen.findByRole('button', { name: 'Gestionar ana' });
    expect(screen.queryByText('obsolete@example.test')).not.toBeInTheDocument(); expect(screen.queryByText('Cambios guardados')).not.toBeInTheDocument(); expect(probe.profile?.email).toBe('root@example.com');
  }, 20000);
});

