import { delay, http, HttpResponse } from 'msw';
import { BASE, ME_URL, adminBody } from './handlers';

/** API exclusivamente simulada. No se capturan valores de contraseña. */
export const profileCalls: { method: string; path: string; keys: string[]; email?: string }[] = [];
export function resetProfileCalls() { profileCalls.length = 0; }
interface ResponseMode { status?: number; delayMs?: number; network?: boolean }
export function profileHandler(method: 'get' | 'patch', path: 'profile' | 'password', body: unknown, mode: ResponseMode = {}) {
  const url = path === 'password' ? `${ME_URL}/password` : ME_URL;
  return http[method](url, async ({ request }) => {
    const sent: unknown = method === 'patch' ? await request.json() : {};
    const record = sent && typeof sent === 'object' ? sent as Record<string, unknown> : {};
    profileCalls.push({ method: method.toUpperCase(), path, keys: Object.keys(record), ...(typeof record.email === 'string' ? { email: record.email } : {}) });
    if (mode.delayMs) await delay(mode.delayMs);
    return mode.network ? HttpResponse.error() : HttpResponse.json(body as Record<string, unknown>, { status: mode.status ?? 200 });
  });
}
export const profileHandlers = [
  http.patch(ME_URL, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    profileCalls.push({ method: 'PATCH', path: 'profile', keys: Object.keys(body), ...(typeof body.email === 'string' ? { email: body.email } : {}) });
    return HttpResponse.json(adminBody({ email: body.email }));
  }),
  http.patch(`${BASE}/api/admin/admins/me/password`, async ({ request }) => {
    const body = await request.json() as Record<string, unknown>;
    profileCalls.push({ method: 'PATCH', path: 'password', keys: Object.keys(body) });
    return HttpResponse.json({ updated: 'root' });
  }),
];
