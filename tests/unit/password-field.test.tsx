import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { PasswordField } from '../../src/components/form/PasswordField';
describe('SP-5: campo de contraseña controlado', () => {
  it('oculta inicialmente y al vaciarlo desde fuera; teclado y autocomplete', async () => {
    const secret = crypto.randomUUID();
    const { rerender } = render(<PasswordField label="Clave de prueba" value={secret} onChange={() => {}} autoComplete="new-password" />);
    const input = screen.getByLabelText('Clave de prueba'); expect(input).toHaveAttribute('type', 'password');
    const toggle = screen.getByRole('button'); toggle.focus(); await userEvent.setup().keyboard('{Enter}');
    expect(input).toHaveAttribute('type', 'text'); expect(toggle).toHaveAttribute('aria-pressed', 'true');
    rerender(<PasswordField label="Clave de prueba" value="" onChange={() => {}} autoComplete="new-password" />);
    expect(input).toHaveAttribute('type', 'password'); expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(input).toHaveAttribute('autocomplete', 'new-password');
  });
});
