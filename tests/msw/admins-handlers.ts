/** Datos simulados: no son evidencia de autorización ni de persistencia real. */
import { http, HttpResponse, delay } from 'msw';
const base = 'http://localhost:8000/api/admin/admins';
const row = (username: string, id: number, extra = {}) => ({ admin_id: id, username, email: `${username}@example.test`, rol: 'Admin', is_active: true, ...extra });
export const adminCalls: { method: string; path: string; keys: string[] }[] = [];
let rows = fixtures();
function fixtures() { return [row('root', 1, { rol: 'SUPERADMIN' }), row('ana', 2), row('sin-email', 3, { email: null }), ...['a/b', 'a?b', 'a#b', 'a%b', 'me'].map((name, index) => row(name, 10 + index))]; }
export function resetAdminMocks() { rows = fixtures(); adminCalls.splice(0); adminMockMode.status = 0; adminMockMode.delay = 0; adminMockMode.invalid = false; }
export const adminMockMode = { status: 0, delay: 0, invalid: false };
async function record(request: Request) {
  let body: Record<string, unknown> = {};
  if (request.body) body = await request.json() as Record<string, unknown>;
  adminCalls.push({ method: request.method, path: new URL(request.url).pathname, keys: Object.keys(body) });
  if (adminMockMode.delay) await delay(adminMockMode.delay);
  return body;
}
function failure() {
  if (adminMockMode.status === -1) return HttpResponse.error();
  if (adminMockMode.status) return HttpResponse.json({ detail: 'Error simulado' }, { status: adminMockMode.status });
  if (adminMockMode.invalid) return HttpResponse.json({ unexpected: true });
  return null;
}
export const adminsHandlers = [
  http.get(base, async ({ request }) => { await record(request); return failure() ?? HttpResponse.json(rows); }),
  http.post(base, async ({ request }) => {
    const body = await record(request); const failed = failure(); if (failed) return failed;
    if (rows.some(a => a.username === body.username || a.email === body.email)) return HttpResponse.json({}, { status: 409 });
    const account = row(String(body.username), Math.max(...rows.map(a => a.admin_id)) + 1, { email: body.email ?? null }); rows.push(account);
    return HttpResponse.json(account, { status: 201 });
  }),
  http.get(`${base}/:username`, async ({ request, params }) => { await record(request); return failure() ?? (rows.find(a => a.username === params.username) ? HttpResponse.json(rows.find(a => a.username === params.username)) : HttpResponse.json({}, { status: 404 })); }),
  http.patch(`${base}/:username`, async ({ request, params }) => {
    const body = await record(request); const failed = failure(); if (failed) return failed;
    const account = rows.find(a => a.username === params.username); if (!account) return HttpResponse.json({}, { status: 404 });
    if (account.rol === 'SUPERADMIN') return HttpResponse.json({}, { status: 403 });
    if (typeof body.email === 'string') account.email = body.email;
    if (typeof body.is_active === 'boolean') account.is_active = body.is_active;
    return HttpResponse.json(account);
  }),
  http.delete(`${base}/:username`, async ({ request, params }) => {
    await record(request); const failed = failure(); if (failed) return failed;
    const account = rows.find(a => a.username === params.username); if (!account) return HttpResponse.json({}, { status: 404 });
    if (account.rol === 'SUPERADMIN') return HttpResponse.json({}, { status: 403 });
    rows = rows.filter(a => a !== account); return HttpResponse.json({ deleted: params.username });
  }),
];
