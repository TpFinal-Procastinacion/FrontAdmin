import { delay, http, HttpResponse } from 'msw';
import { ANALYTICS } from './analytics-handlers';

export const tcCalls: Record<string, URL[]> = {};
export function resetTcCalls() {
  for (const key of Object.keys(tcCalls)) delete tcCalls[key];
}

export function tasksByStatusHandler(body: unknown, status = 200, milliseconds = 0) {
  return http.get(`${ANALYTICS}/tasks/by-status`, async ({ request }) => {
    const url = new URL(request.url);
    (tcCalls['tasks/by-status'] ??= []).push(url);
    if (milliseconds) await delay(milliseconds);
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}

export function tasksSummaryHandler(body: unknown, status = 200) {
  return http.get(`${ANALYTICS}/tasks/summary`, ({ request }) => {
    (tcCalls['tasks/summary'] ??= []).push(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}

export function challengesSummaryHandler(body: unknown, status = 200) {
  return http.get(`${ANALYTICS}/challenges/summary`, ({ request }) => {
    (tcCalls['challenges/summary'] ??= []).push(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}

/**
 * Por defecto, TC3 responde con un ítem (filtro vigente reflejado en el eco)
 * de forma dinámica para cubrir los tres filtros sin registrar tres handlers.
 */
export const tasksCompetenciesHandlers = [
  http.get(`${ANALYTICS}/tasks/summary`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status') ?? 'all';
    (tcCalls['tasks/summary'] ??= []).push(url);
    return HttpResponse.json({ status_filter: status, avg_tasks_per_user: 0.6,
      avg_completed_tasks_per_user: status === 'not-completed' ? 0.2 : 0.4 });
  }),
  http.get(`${ANALYTICS}/tasks/by-status`, ({ request }) => {
    const url = new URL(request.url);
    const status = url.searchParams.get('status') ?? 'all';
    (tcCalls['tasks/by-status'] ??= []).push(url);
    const items = status === 'all'
      ? [{ status: 'completed', count: 2 }, { status: 'pending', count: 1 }, { status: null, count: 1 }]
      : status === 'completed'
        ? [{ status: 'completed', count: 2 }]
        : [{ status: 'pending', count: 1 }];
    return HttpResponse.json({ status_filter: status, items });
  }),
];
