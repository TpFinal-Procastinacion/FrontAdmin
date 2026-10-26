import { render } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { routes } from '../../src/app/router';
import { writeSession } from '../../src/session/storage';
import { SessionProvider } from '../../src/session/SessionProvider';
import { useSession } from '../../src/session/useSession';
import type { SessionSnapshot } from '../../src/session/machine';
import type { AdminProfile } from '../../src/api/adapters/admins';

export const TIMEZONE = 'America/Argentina/Buenos_Aires';

/** Guarda una sesión en `sessionStorage` como la dejaría un login previo en la misma pestaña. */
export function seedSession(expiresInMs = 60 * 60 * 1000) {
  const expiresAt = Date.now() + expiresInMs;
  writeSession({ v: 1, accessToken: 'tok-123', tokenType: 'bearer', expiresAt, timezone: TIMEZONE });
  return expiresAt;
}

/**
 * Renderiza la app con las rutas reales (`src/app/router.tsx`), no con árboles armados a mano,
 * y expone el snapshot público de la sesión para pruebas de consultas protegidas.
 */
export function renderApp(initialEntries: string[] = ['/']) {
  const probe: { snapshot: SessionSnapshot | undefined; profile: AdminProfile | null } = { snapshot: undefined, profile: null };
  function Probe() {
    const session = useSession();
    probe.snapshot = session.snapshot;
    probe.profile = session.profile;
    return null;
  }
  const router = createMemoryRouter(routes, { initialEntries });
  const utils = render(
    <SessionProvider>
      <Probe />
      <RouterProvider router={router} />
    </SessionProvider>,
  );
  return { router, probe, ...utils };
}

/** Snapshot autenticado o error: evita aserciones `!` repetidas en las pruebas. */
export function authenticatedSnapshot(probe: { snapshot: SessionSnapshot | undefined }) {
  const s = probe.snapshot;
  if (s?.status !== 'authenticated') throw new Error(`Se esperaba sesión autenticada, hay: ${s?.status}`);
  return s;
}
