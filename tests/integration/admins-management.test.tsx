import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { seedSession, renderApp } from './renderApp';
import { adminCalls, adminMockMode } from '../msw/admins-handlers';
import { server } from '../msw/server';
const base = 'http://localhost:8000/api/admin/admins';
async function start() { seedSession(); const app = renderApp(['/administradores']); await screen.findByRole('button', { name: 'Gestionar ana' }); return { ...app, user: userEvent.setup() }; }
async function createFields(user: ReturnType<typeof userEvent.setup>, username = 'nueva') {
  await user.click(screen.getByRole('button', { name: 'Nueva cuenta' }));
  await user.type(screen.getByLabelText('Usuario'), username);
  await user.type(screen.getByLabelText('Contraseña nueva', { exact: true }), 'ficticia-123');
  await user.type(screen.getByLabelText('Confirmar contraseña nueva'), 'ficticia-123');
}
describe('Administradores (simulado)', () => {
  it('busca por usuario o email y filtra estados sin modificar cuentas ni consultar de nuevo', async () => {
    const { user } = await start();
    const previousCalls = adminCalls.length;
    const search = screen.getByRole('searchbox', { name: 'Buscar cuenta' });
    await user.type(search, 'ANA@EXAMPLE');
    expect(screen.getByRole('button', { name: 'Gestionar ana' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Gestionar sin-email' })).not.toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText('Estado de la cuenta'), 'inactive');
    expect(screen.getByText('No encontramos cuentas con esos filtros')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpiar filtros' }));
    expect(search).toHaveValue('');
    expect(screen.getByRole('button', { name: 'Gestionar sin-email' })).toBeInTheDocument();
    expect(adminCalls.length).toBe(previousCalls);
  });
  it('muestra solo campos públicos y protege cuentas reservadas', async () => {
    await start();
    expect(screen.getByText('Sin email')).toBeInTheDocument();
    expect(screen.getByText('Cuenta protegida')).toBeInTheDocument();
    expect(screen.getAllByText('Esta cuenta no se puede gestionar desde el panel')).toHaveLength(5);
    expect(screen.queryByRole('button', { name: 'Gestionar root' })).not.toBeInTheDocument();
    expect(adminCalls.filter(a => a.method === 'GET' && a.path.endsWith('/admins'))).toHaveLength(1);
  });
  it('crea sin rol ni confirmación, limpia secretos y reconsulta', async () => {
    const { user } = await start(); await createFields(user);
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await screen.findByRole('button', { name: 'Gestionar nueva' });
    expect(screen.getByText('Administrador creado')).toBeInTheDocument();
    expect(adminCalls.find(a => a.method === 'POST')?.keys.sort()).toEqual(['password', 'username']);
    expect(screen.queryByLabelText('Contraseña nueva', { exact: true })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Nueva cuenta' })).toHaveFocus();
  });
  it('valida localmente sin enviar y permite comprobar un conflicto', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Nueva cuenta' }));
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    expect(adminCalls.some(a => a.method === 'POST')).toBe(false); expect(screen.getByLabelText('Usuario')).toHaveFocus();
    await user.type(screen.getByLabelText('Usuario'), 'ana');
    await user.type(screen.getByLabelText('Contraseña nueva', { exact: true }), 'ficticia-123'); await user.type(screen.getByLabelText('Confirmar contraseña nueva'), 'ficticia-123');
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' }));
    await screen.findByText('El usuario o el email pueden estar en uso');
    await user.click(screen.getByRole('button', { name: 'Comprobar usuario' }));
    await screen.findByText(/Existe una cuenta con ese usuario/);
  });
  it('edita solo cambios, conserva false y no agrega contraseña', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    await waitFor(() => expect(screen.queryByText('Consultando cuenta…')).not.toBeInTheDocument());
    await user.click(screen.getByLabelText('Cuenta activa'));
    expect(screen.getByText(/Las sesiones abiertas pueden seguir activas/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Guardar cambios' })); await screen.findByText('Cambios guardados');
    expect(adminCalls.find(a => a.method === 'PATCH')?.keys).toEqual(['is_active']); expect(screen.getByLabelText('Cuenta activa')).not.toBeChecked();
  });
  it('elimina con confirmación y Cancelar inicialmente enfocado, Escape no envía', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    await user.click(screen.getByRole('button', { name: 'Eliminar…' }));
    let dialog = screen.getByRole('alertdialog'); expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus();
    await user.keyboard('{Escape}'); expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument(); expect(adminCalls.some(a => a.method === 'DELETE')).toBe(false);
    expect(screen.getByRole('button', { name: 'Eliminar…' })).toHaveFocus();
    await user.click(screen.getByRole('button', { name: 'Eliminar…' })); dialog = screen.getByRole('alertdialog');
    await user.click(within(dialog).getByRole('button', { name: 'Eliminar' }));
    await screen.findByText('Administrador eliminado'); expect(screen.queryByRole('button', { name: 'Gestionar ana' })).not.toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Cuentas' })).toHaveFocus();
  });
  it('restablece con cuerpo separado y nunca inicia sesión para comprobar', async () => {
    const { user } = await start(); await user.click(screen.getByRole('button', { name: 'Gestionar ana' }));
    await user.click(screen.getByRole('button', { name: 'Restablecer contraseña…' })); const dialog = screen.getByRole('dialog');
    expect(within(dialog).queryByLabelText(/actual/i)).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText('Contraseña nueva', { exact: true }), 'ficticia-reset'); await user.type(within(dialog).getByLabelText('Confirmar contraseña nueva'), 'ficticia-reset');
    await user.click(within(dialog).getByRole('button', { name: 'Restablecer contraseña' }));
    await screen.findByText('Contraseña restablecida'); expect(screen.queryByRole('dialog')).not.toBeInTheDocument(); expect(adminCalls.find(a => a.method === 'PATCH')?.keys).toEqual(['password']);
  });
  it.each([500, -1, 200])('resultado de creación incierto %s no repite y permite comprobar', async code => {
    const { user } = await start(); await createFields(user);
    adminMockMode.status = code === 200 ? 0 : code; adminMockMode.invalid = code === 200;
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' })); await screen.findByText(/No pudimos confirmar el resultado/);
    expect(screen.getByRole('alert')).toHaveTextContent(/Aviso.*No pudimos confirmar/);
    expect(adminCalls.filter(a => a.method === 'POST')).toHaveLength(1);
    adminMockMode.status = 0; adminMockMode.invalid = false;
    await user.click(screen.getByRole('button', { name: 'Comprobar' })); await screen.findByText(/No figura creada en este momento/);
    expect(screen.getByLabelText('Contraseña nueva', { exact: true })).toHaveValue('ficticia-123');
  });
  it('un 403 de lista vacía la pantalla y conserva la sesión', async () => {
    const { user } = await start(); adminMockMode.status = 403; await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    await screen.findByText('No tenés permiso para ver esta sección'); expect(screen.queryByText('ana')).not.toBeInTheDocument(); expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });
  it('un error de reconsulta conserva lista y éxito de escritura', async () => {
    const { user } = await start(); await createFields(user);
    server.use(http.get(base, () => HttpResponse.json({}, { status: 500 })));
    await user.click(screen.getByRole('button', { name: 'Crear cuenta' })); await screen.findByText('Administrador creado'); await screen.findByText(/Se conserva la última lista/);
    expect(screen.getByRole('button', { name: 'Gestionar nueva' })).toBeInTheDocument();
  });
});


