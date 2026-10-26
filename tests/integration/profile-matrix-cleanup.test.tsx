import { act, fireEvent, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { profileHandler } from '../msw/profile-handlers';

// Matriz de data-model §9 con la pantalla y sesión reales; equivale a T051 sin simular su implementación.
describe('matriz de limpieza de perfil', () => {
  it.each(['logout', 'expiration', 'unauthorized', 'leave'])('%s elimina los campos y su visibilidad', async (event) => {
    if (event === 'expiration') vi.useFakeTimers({ shouldAdvanceTime: true });
    seedSession(10000); const { probe } = renderApp(['/perfil']); await screen.findByLabelText('Email');
    const secret = crypto.randomUUID();
    for (const label of ['Contraseña actual', 'Contraseña nueva', 'Confirmar contraseña nueva']) fireEvent.change(screen.getByLabelText(label), { target: { value: secret } });
    const user = userEvent.setup({ ...(event === 'expiration' ? { advanceTimers: vi.advanceTimersByTime } : {}) });
    await user.click(screen.getAllByRole('button', { name: 'Mostrar contraseña' })[0]);
    if (event === 'expiration') await act(async () => { vi.advanceTimersByTime(11000); });
    else if (event === 'logout') await user.click(screen.getByRole('button', { name: 'Cerrar sesión' }));
    else if (event === 'unauthorized') {
      server.use(profileHandler('get', 'profile', {}, { status: 401 }));
      await user.click(screen.getByRole('button', { name: 'Actualizar perfil' }));
      await screen.findByText('Tu sesión expiró. Ingresá nuevamente');
    } else await user.click(screen.getByRole('link', { name: 'Inicio' }));
    expect(screen.queryByLabelText('Contraseña actual')).not.toBeInTheDocument();
    expect(JSON.stringify({ snapshot: probe.snapshot, profile: probe.profile, stored: sessionStorage.getItem('frontadmin.session.v1') }).includes(secret)).toBe(false);
    if (event === 'leave') {
      await user.click(screen.getByRole('link', { name: 'Mi perfil' }));
      expect(await screen.findByLabelText('Contraseña actual')).toHaveValue('');
      expect(screen.getAllByRole('button', { name: 'Mostrar contraseña' })[0]).toHaveAttribute('aria-pressed', 'false');
    } else expect(probe.profile).toBeNull();
  });
});
