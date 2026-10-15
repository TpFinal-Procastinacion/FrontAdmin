import { http, HttpResponse } from 'msw';

export const BASE = 'http://localhost:8000';
export const LOGIN_URL = `${BASE}/api/admin/auth/login`;
export const ME_URL = `${BASE}/api/admin/admins/me`;

export const futureExpiry = () => Date.now() + 60 * 60 * 1000;

export const loginOk = () =>
  HttpResponse.json({ access_token: 'tok-123', token_type: 'bearer', expires_at: futureExpiry() });

export const adminBody = (overrides: Record<string, unknown> = {}) => ({
  admin_id: 1,
  username: 'root',
  email: 'root@example.com',
  rol: 'SUPERADMIN',
  is_active: true,
  created_by: null,
  created_at: '2026-01-01T00:00:00Z',
  ...overrides,
});

/** Handlers por defecto: login OK y /me SUPERADMIN activo. Cada test usa `server.use(...)` para variantes. */
export const handlers = [
  http.post(LOGIN_URL, () => loginOk()),
  http.get(ME_URL, () => HttpResponse.json(adminBody())),
];

/** Variantes de login (T018). */
export const loginVariants = {
  ok: http.post(LOGIN_URL, () => loginOk()),
  unauthorized: http.post(LOGIN_URL, () =>
    HttpResponse.json({ detail: 'Usuario o contraseña incorrectos' }, { status: 401 }),
  ),
  validation: http.post(LOGIN_URL, () =>
    HttpResponse.json({ detail: [{ loc: ['body', 'timezone'], msg: 'timezone inválida' }] }, { status: 422 }),
  ),
  server: http.post(LOGIN_URL, () => HttpResponse.json({ detail: 'internal_error' }, { status: 500 })),
  network: http.post(LOGIN_URL, () => HttpResponse.error()),
};

/** Variantes de /me (T018). */
export const meVariants = {
  superadmin: http.get(ME_URL, () => HttpResponse.json(adminBody())),
  admin: http.get(ME_URL, () => HttpResponse.json(adminBody({ admin_id: 2, username: 'ana', rol: 'Admin' }))),
  inactive: http.get(ME_URL, () => HttpResponse.json(adminBody({ is_active: false }))),
  unknownRole: http.get(ME_URL, () => HttpResponse.json(adminBody({ rol: 'Otro' }))),
  unauthorized: http.get(ME_URL, () =>
    HttpResponse.json({ detail: 'No autenticado o sesión expirada' }, { status: 401 }),
  ),
  notFound: http.get(ME_URL, () => HttpResponse.json({ detail: 'No encontrado' }, { status: 404 })),
  server: http.get(ME_URL, () => HttpResponse.json({ detail: 'internal_error' }, { status: 500 })),
  network: http.get(ME_URL, () => HttpResponse.error()),
};
