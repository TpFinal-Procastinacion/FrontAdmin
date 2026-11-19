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
export const eventsFixture = {
  available: true, total_events: 3, users: 2, groups: 1,
  days: 30, timezone: 'UTC', from_date: '2026-11-01', through_date: '2026-11-16',
  by_type: [{ event_type: 'streak_broken', count: 2 }, { event_type: 'challenge_started', count: 1 }],
  by_day: [{ day: '2026-11-16', count: 3 }],
  recent: [{ event_id: 'event-1', event_type: 'streak_broken', user_id: 'usuario-ejemplo', group_id: null,
    challenge_id: null, timestamp: 1794837600000, received_time_used: false }],
};
export const analyticsHandlers = [
  http.get(`${ANALYTICS}/events/summary`, ({ request }) => {
    const url = new URL(request.url);
    (analyticsCalls['events/summary'] ??= []).push(url);
    return HttpResponse.json({ ...eventsFixture, days: Number(url.searchParams.get('days')),
      timezone: request.headers.get('X-Client-Timezone') ?? 'UTC' });
  }),
  http.get(`${ANALYTICS}/screen-time/age-range`, ({ request }) => {
    const url = new URL(request.url);
    (analyticsCalls['screen-time/age-range'] ??= []).push(url);
    return HttpResponse.json({ age_range: `${url.searchParams.get('min_age')}-${url.searchParams.get('max_age')}`, avg_minutes: 75 });
  }),
  http.get(`${ANALYTICS}/registration-period`, ({ request }) => {
    const url = new URL(request.url);
    (analyticsCalls['registration-period'] ??= []).push(url);
    return HttpResponse.json({ period: url.searchParams.get('period'), labels: ['2026-10', '2026-11'], values: [2, 3] });
  }),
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
