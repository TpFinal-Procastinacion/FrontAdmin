import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { seedSession, renderApp } from './renderApp';
import { Alert } from '../../src/components/form/Alert';
import { TextField } from '../../src/components/form/TextField';
import { PasswordField } from '../../src/components/form/PasswordField';
import { Button } from '../../src/components/form/Button';
describe('007: presentación accesible sin alterar operaciones', () => {
  it('el layout tiene un main, salto al contenido y destino activo', async () => {
    seedSession(); renderApp(['/perfil']); await screen.findByRole('heading', { name: 'Mi perfil' });
    const main = screen.getByRole('main'); expect(main).toHaveAttribute('id', 'contenido'); expect(screen.getAllByRole('main')).toHaveLength(1);
    const skip = screen.getByRole('link', { name: 'Saltar al contenido' }); expect(skip).toHaveAttribute('href', '#contenido');
    expect(screen.getByRole('link', { name: 'Mi perfil' })).toHaveAttribute('aria-current', 'page');
    await userEvent.setup().click(skip); expect(main).toHaveFocus();
  });
  it('avisos llevan etiqueta en el DOM y severidad semántica', () => {
    const { rerender } = render(<Alert kind="warning">Resultado pendiente</Alert>); expect(screen.getByRole('alert')).toHaveTextContent('Aviso'); expect(screen.getByText('Resultado pendiente')).toBeInTheDocument();
    rerender(<Alert kind="success">Guardado</Alert>); expect(screen.getByRole('status')).toHaveTextContent('Éxito');
    rerender(<Alert kind="error">No se pudo guardar</Alert>); expect(screen.getByRole('alert')).toHaveTextContent('Error');
  });
  it('campos asocian ayuda, error y descripción externa sin perder ninguna', () => {
    render(<><p id="external-help">Ayuda externa</p><TextField label="Email de prueba" hint="Usá un email completo" error="Revisá el email" aria-describedby="external-help" /><PasswordField label="Clave de prueba" hint="Usá entre 8 y 128 caracteres" /></>);
    const email = screen.getByLabelText('Email de prueba'); expect(email).toHaveAccessibleDescription(/Ayuda externa.*Usá un email completo.*Error: Revisá el email/); expect(email).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Clave de prueba')).toHaveAccessibleDescription('Usá entre 8 y 128 caracteres');
  });
  it('busy mantiene progreso y deshabilita la acción', () => { render(<Button variant="danger" busy>Eliminando…</Button>); const button = screen.getByRole('button', { name: 'Eliminando…' }); expect(button).toBeDisabled(); expect(button).toHaveAttribute('aria-busy', 'true'); });
  it('el perfil muestra requisitos y cada contraseña se revela independientemente', async () => {
    seedSession(); renderApp(['/perfil']); const user = userEvent.setup();
    const current = await screen.findByLabelText('Contraseña actual'); const next = screen.getByLabelText('Contraseña nueva', { exact: true }); const confirmation = screen.getByLabelText('Confirmar contraseña nueva');
    expect(next).toHaveAccessibleDescription(/8 y 128/); expect(confirmation).toHaveAccessibleDescription('Repetí exactamente la contraseña nueva');
    await user.click(within(current.closest('.field') as HTMLElement).getByRole('button', { name: 'Mostrar contraseña' }));
    expect(current).toHaveAttribute('type', 'text'); expect(next).toHaveAttribute('type', 'password'); expect(confirmation).toHaveAttribute('type', 'password');
  });
});
