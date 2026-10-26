import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { axe } from 'vitest-axe';
import { expect, it } from 'vitest';
import { seedSession, renderApp } from '../integration/renderApp';
it('lista, panel, creación y diálogos accesibles (simulado)', async () => {
  seedSession(); const { container } = renderApp(['/administradores']); const user = userEvent.setup();
  await screen.findByRole('button', { name: 'Gestionar ana' }); expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole('button', { name: 'Nueva cuenta' })); expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole('button', { name: 'Gestionar ana' })); expect(await axe(container)).toHaveNoViolations();
  await user.click(screen.getByRole('button', { name: 'Restablecer contraseña…' })); expect(await axe(screen.getByRole('dialog'))).toHaveNoViolations();
  await user.keyboard('{Escape}'); expect(screen.getByRole('button', { name: 'Restablecer contraseña…' })).toHaveFocus();
  await user.click(screen.getByRole('button', { name: 'Eliminar…' })); expect(await axe(screen.getByRole('alertdialog'))).toHaveNoViolations();
  await user.keyboard('{Tab}'); expect(screen.getByRole('button', { name: 'Eliminar' })).toHaveFocus();
  await user.keyboard('{Tab}'); expect(screen.getByRole('button', { name: 'Cancelar' })).toHaveFocus();
});


