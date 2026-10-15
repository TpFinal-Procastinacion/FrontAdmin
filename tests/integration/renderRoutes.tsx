// Redactado sin ejecutar: requiere vitest, RTL y msw (gate G-TEST).
import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { vi } from 'vitest';
import { HomePage } from '../../src/pages/HomePage';
import { LoginPage } from '../../src/pages/LoginPage';
import { RedirectIfAuthenticated } from '../../src/routes/RedirectIfAuthenticated';
import { RequireSession } from '../../src/routes/RequireSession';
import { SessionProvider } from '../../src/session/SessionProvider';

vi.stubEnv('VITE_API_BASE_URL', 'http://localhost:8000');

export function renderRoutes(initialEntries: string[]) {
  const router = createMemoryRouter(
    [
      {
        path: '/login',
        element: (
          <RedirectIfAuthenticated>
            <LoginPage />
          </RedirectIfAuthenticated>
        ),
      },
      {
        element: <RequireSession />,
        children: [
          { path: '/', element: <HomePage /> },
          { path: '/administradores', element: <h1>Administradores</h1> },
        ],
      },
    ],
    { initialEntries },
  );
  render(
    <SessionProvider>
      <RouterProvider router={router} />
    </SessionProvider>,
  );
  return router;
}
