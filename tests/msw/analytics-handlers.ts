import { delay, http, HttpResponse } from 'msw';
import { BASE } from './handlers';

// Fixtures simuladas, exclusivas de pruebas. No representan datos de QA reales.
export const ANALYTICS = `${BASE}/api/admin/analytics`;
export const analyticsCalls: Record<string, URL[]> = {};
export function resetAnalyticsCalls() {
  for (const key of Object.keys(analyticsCalls)) delete analyticsCalls[key];
}
export function analyticsHandler(path: string, body: unknown, status = 200, milliseconds = 0) {
  return http.get(`${ANALYTICS}/${path}`, async ({ request }) => {
    (analyticsCalls[path] ??= []).push(new URL(request.url));
    if (milliseconds) await delay(milliseconds);
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}
export const analyticsHandlers = [
  analyticsHandler('users/total', { total_users: 5 }),
  http.get(`${ANALYTICS}/users/active`, ({ request }) => {
    const url = new URL(request.url);
    (analyticsCalls['users/active'] ??= []).push(url);
    const period = url.searchParams.get('period');
    return HttpResponse.json(period === 'total' ? { active_users: 1 } : {
      period, period_key: url.searchParams.get('period_key'), active_users: 1,
    });
  }),
  analyticsHandler('apps/top5', { labels: ['Instagram', 'sin dato'], values: [45, 20], percentages: null }),
];
