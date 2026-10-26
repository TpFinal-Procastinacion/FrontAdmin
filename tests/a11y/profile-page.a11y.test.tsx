import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { renderApp, seedSession } from '../integration/renderApp';
import { profileHandler } from '../msw/profile-handlers';
import { server } from '../msw/server';
describe('accesibilidad de Mi perfil', () => {
  it('formularios independientes con etiquetas, leyendas, errores asociados y foco local', async () => {
    seedSession(); const { container } = renderApp(['/perfil']); await screen.findByLabelText('Email');
    expect(screen.getAllByRole('form')).toHaveLength(2); expect(screen.getAllByRole('group')).toHaveLength(2);
    expect(await axe(container)).toHaveNoViolations();
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'invalid' } });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Guardar email' }));
    expect(screen.getByLabelText('Email')).toHaveFocus(); expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/Ingresá un email válido/);
    expect(await axe(container)).toHaveNoViolations();
  });
  it('visibilidad de contraseña y resultado incierto mantienen semántica y no mueven el foco al mensaje', async () => {
    server.use(profileHandler('patch', 'profile', {}, { status: 503 }));
    seedSession(); const { container } = renderApp(['/perfil']); await screen.findByLabelText('Email');
    const user = userEvent.setup(); const toggle = screen.getAllByRole('button', { name: 'Mostrar contraseña' })[0];
    toggle.focus(); await user.keyboard('{Enter}'); expect(toggle).toHaveAttribute('aria-pressed', 'true');
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@x.com' } });
    await user.click(screen.getByRole('button', { name: 'Guardar email' })); await screen.findByText(/No pudimos confirmar si tu email/);
    const email = screen.getByRole('form', { name: 'Modificar email' });
    expect(within(email).getByRole('alert')).toHaveTextContent('No pudimos confirmar');
    expect(await axe(container)).toHaveNoViolations();
  });
});
