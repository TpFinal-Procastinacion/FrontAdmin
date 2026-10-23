import { http, HttpResponse } from 'msw';
import { ANALYTICS } from './analytics-handlers';

export const demoCalls: Record<string, URL[]> = {};
export function resetDemoCalls() {
  for (const key of Object.keys(demoCalls)) delete demoCalls[key];
}

export function ageAverageHandler(body: unknown, status = 200) {
  return http.get(`${ANALYTICS}/age/average`, ({ request }) => {
    (demoCalls['age/average'] ??= []).push(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}

export function genderHandler(body: unknown, status = 200) {
  return http.get(`${ANALYTICS}/gender`, ({ request }) => {
    (demoCalls['gender'] ??= []).push(new URL(request.url));
    return HttpResponse.json(body as Record<string, unknown>, { status });
  });
}

/** Conjunto de referencia por defecto (data-model, contrato A11/A13). */
export const demographicsHandlers = [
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
  // DD3/DD4 bloqueadas: si algo los consultara por error, el test debe fallar
  // por "solicitud inesperada sin handler" salvo que se registre explícitamente.
];
