/** Lee y valida la configuración de entorno (FR-020). */
export function readApiBaseUrl(raw: unknown): string {
  if (typeof raw !== 'string' || raw.trim() === '') {
    throw new Error(
      'Falta la variable VITE_API_BASE_URL. Copiá .env.example a .env y definila (ej.: http://localhost:8000).',
    );
  }
  const value = raw.trim().replace(/\/+$/, '');
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('protocolo');
  } catch {
    throw new Error('VITE_API_BASE_URL no es una URL http(s) válida.');
  }
  return value;
}

let cached: string | null = null;

export function getApiBaseUrl(): string {
  if (cached === null) {
    cached = readApiBaseUrl(import.meta.env.VITE_API_BASE_URL);
  }
  return cached;
}
