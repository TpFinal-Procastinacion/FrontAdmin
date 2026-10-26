import { delay, http, HttpResponse } from 'msw';
import { ANALYTICS } from './analytics-handlers';

export const demoCalls: Record<string, URL[]> = {};
export const demoCountryCalls: Record<string, number> = {};
export function resetDemoCalls() {
  for (const key of Object.keys(demoCalls)) delete demoCalls[key];
  for (const key of Object.keys(demoCountryCalls)) delete demoCountryCalls[key];
}

/** Fixtures explícitamente simuladas; nunca se importan desde src ni habilitan gates. */
export const simulatedDemoData = {
  age: { avg_age: 24 },
  ageText: { avg_age: '24.0000000000000000' },
  gender: { labels: ['Hombre', 'Mujer', 'No binario', 'sin dato'], values: [4, 3, 1, 2], percentages: [40, 30, 10, 20] },
  country: { labels: ['Argentina', 'Chile', 'sin dato'], values: [5, 2, 3], percentages: [50, 20, 30] },
  devices: { labels: ['Samsung Galaxy S25', 'Android'], values: [6, 4], percentages: null },
};

export function demoHandler(endpoint: string, body: unknown, options: { status?: number; delayMs?: number; networkError?: boolean } = {}) {
  return http.get(`${ANALYTICS}/${endpoint}`, async ({ request }) => {
    const url = new URL(request.url);
    (demoCalls[endpoint] ??= []).push(url);
    if (endpoint === 'country') {
      const key = JSON.stringify(url.searchParams.get('country'));
      demoCountryCalls[key] = (demoCountryCalls[key] ?? 0) + 1;
    }
    if (options.delayMs) await delay(options.delayMs);
    return options.networkError ? HttpResponse.error() : HttpResponse.json(body as Record<string, unknown>, { status: options.status ?? 200 });
  });
}

// Se instalan explícitamente en las pruebas que deben detectar tráfico prohibido.
export const simulatedBlockedHandlers = [
  demoHandler('country', simulatedDemoData.country), demoHandler('devices', simulatedDemoData.devices),
];

export function ageAverageHandler(body: unknown, status = 200) {
  return demoHandler('age/average', body, { status });
}

export function genderHandler(body: unknown, status = 200) {
  return demoHandler('gender', body, { status });
}

/** Conjunto de referencia por defecto (data-model, contrato A11/A13). */
export const demographicsHandlers = [
  http.get(`${ANALYTICS}/country`, ({ request }) => {
    const url = new URL(request.url);
    (demoCalls.country ??= []).push(url);
    const country = url.searchParams.get('country');
    const index = simulatedDemoData.country.labels.indexOf(country ?? '');
    const body = country === null ? simulatedDemoData.country : index < 0
      ? { labels: [], values: [], percentages: [] }
      : { labels: [country], values: [simulatedDemoData.country.values[index]], percentages: [simulatedDemoData.country.percentages[index]] };
    return HttpResponse.json(body);
  }),
  http.get(`${ANALYTICS}/age/average`, ({ request }) => {
    (demoCalls['age/average'] ??= []).push(new URL(request.url));
    return HttpResponse.json({ avg_age: 24.0 });
  }),
  http.get(`${ANALYTICS}/gender`, ({ request }) => {
    (demoCalls['gender'] ??= []).push(new URL(request.url));
    return HttpResponse.json({
      labels: ['Hombre', 'Mujer', 'No binario', 'sin dato'],
      values: [4.0, 3.0, 1.0, 2.0],
      percentages: [40.0, 30.0, 10.0, 20.0],
    });
  }),
  // DD4 bloqueada: si algo la consultara por error, el test debe fallar
  // por "solicitud inesperada sin handler" salvo que se registre explícitamente.
];
