import { expect } from 'vitest';

// No mocks, no login automático ni escritura de datos. Token de una cuenta de prueba.
export const realDemoEnabled = import.meta.env.RUN_REAL_DEMOGRAPHICS === '1';
export const referenceEnabled = import.meta.env.REAL_DEMO_REFERENCE === '1';
export const emptyEnabled = import.meta.env.REAL_DEMO_EMPTY === '1';
export const coldCacheEnabled = import.meta.env.REAL_DEMO_COLD_CACHE === '1';
export const realBase = import.meta.env.REAL_API_BASE_URL?.replace(/\/$/, '') ?? '';
export const realOrigin = import.meta.env.REAL_PANEL_ORIGIN ?? 'http://localhost:5173';

export async function realGet(endpoint: string): Promise<unknown> {
  expect(realBase, 'Configurar REAL_API_BASE_URL con el entorno real de pruebas').toMatch(/^https?:\/\//);
  const token = import.meta.env.REAL_API_TOKEN;
  expect(Boolean(token), 'Configurar REAL_API_TOKEN sin guardarlo en archivos versionados').toBe(true);
  const response = await fetch(`${realBase}/api/admin/analytics/${endpoint}`, {
    headers: { Authorization: `Bearer ${token}`, 'X-Client-Timezone': 'America/Argentina/Buenos_Aires', Origin: realOrigin },
    signal: AbortSignal.timeout(15_000),
  });
  expect(response.status).toBe(200);
  return response.json();
}

export async function checkRealCors() {
  expect(realBase).toMatch(/^https?:\/\//);
  const response = await fetch(`${realBase}/api/admin/analytics/age/average`, {
    method: 'OPTIONS',
    headers: { Origin: realOrigin, 'Access-Control-Request-Method': 'GET', 'Access-Control-Request-Headers': 'authorization,x-client-timezone' },
    signal: AbortSignal.timeout(15_000),
  });
  expect(response.ok).toBe(true);
  expect(['*', realOrigin]).toContain(response.headers.get('Access-Control-Allow-Origin'));
  expect(response.headers.get('Access-Control-Allow-Methods')).toMatch(/GET/i);
  const allowed = response.headers.get('Access-Control-Allow-Headers')?.toLowerCase() ?? '';
  expect(allowed === '*' || (allowed.includes('authorization') && allowed.includes('x-client-timezone'))).toBe(true);
}
