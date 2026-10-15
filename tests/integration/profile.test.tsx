// Redactado sin ejecutar: requiere vitest, RTL, user-event y msw (gate G-TEST).
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../../src/pages/HomePage';
import { LoginPage } from '../../src/pages/LoginPage';
import { SessionProvider } from '../../src/session/SessionProvider';
import { STORAGE_KEY } from '../../src/session/storage';
import { meVariants } from '../msw/handlers';
import { server } from '../msw/server';

vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000');

async function loginWith(me: Parameters<typeof server.use>[0]) {
  server.use(me);
  const router = createMemoryRouter(
    [
      { path: '/login', element: <LoginPage /> },
      { path: '/', element: <HomePage /> },
    ],
    { initialEntries: ['/login'] },
  );
  render(
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>,
  );
  const user = userEvent.setup();
  await user.type(screen.getByLabelText('Usuario'), 'root');
  await user.type(screen.getByLabelText('Contraseña'), 'secreto');
  await user.click(screen.getByRole('button', { name: 'Ingresar' }));
}

describe('Perfil (FR-011–FR-013)', () => {
  beforeEach(() => sessionStorage.clear());

  it('/me 404 → "No se pudo obtener tu perfil de administrador" y sesión borrada', async () => {
    await loginWith(meVariants.notFound);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo obtener tu perfil de administrador');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('rol desconocido → mismo mensaje y sesión borrada', async () => {
    await loginWith(meVariants.unknownRole);
    expect(await screen.findByRole('alert')).toHaveTextContent('No se pudo obtener tu perfil de administrador');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('is_active=false → "Tu cuenta está desactivada" y sesión borrada', async () => {
    await loginWith(meVariants.inactive);
    expect(await screen.findByRole('alert')).toHaveTextContent('Tu cuenta está desactivada');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });
});
