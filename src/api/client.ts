import { getApiBaseUrl } from '../config/env';
import { ApiError, apiErrorFromResponse } from './errors';

const REQUEST_TIMEOUT_MS = 15_000;

export type Query = Readonly<Record<string, string | number>>;

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  query?: Query;
  body?: unknown;
  token?: string;
  timezone?: string;
  signal?: AbortSignal;
}

/** `fetch` único de la app. Devuelve el JSON o lanza `ApiError`. */
export async function requestJson(path: string, options: RequestOptions = {}): Promise<unknown> {
  const { method = 'GET', query, body, token, timezone, signal } = options;

  const qs = query
    ? '?' + new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString()
    : '';
  const url = `${getApiBaseUrl()}${path}${qs}`;

  const headers: Record<string, string> = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers['Authorization'] = `Bearer ${token}`;
  if (token && timezone) headers['X-Client-Timezone'] = timezone;

  if (signal?.aborted) throw new ApiError('aborted');

  const controller = new AbortController();
  let timedOut = false;
  const onAbort = () => controller.abort();
  signal?.addEventListener('abort', onAbort, { once: true });
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, REQUEST_TIMEOUT_MS);

  try {
    let response: Response;
    try {
      response = await fetch(url, {
        method,
        headers,
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal: controller.signal,
      });
    } catch {
      if (signal?.aborted) throw new ApiError('aborted');
      throw new ApiError('network', timedOut ? 'timeout' : '');
    }

    let parsed: unknown = undefined;
    let parseFailed = false;
    try {
      parsed = await response.json();
    } catch {
      parseFailed = true;
    }

    if (signal?.aborted) throw new ApiError('aborted');
    if (!response.ok) throw apiErrorFromResponse(response.status, parsed);
    if (parseFailed) throw new ApiError('invalidResponse', '', response.status);
    return parsed;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', onAbort);
  }
}

/* ---------- Consultas protegidas (data-model §6) ---------- */

export interface ClientBindings {
  getToken: () => string | null;
  getExpiresAt: () => number | null;
  getTimezone: () => string | null;
  getGeneration: () => number;
  getSessionSignal: () => AbortSignal | null;
  /** Se invoca una sola vez por 401 de la generación vigente. */
  onUnauthorized: (generation: number) => void;
}

let bindings: ClientBindings | null = null;
let unauthorizedGeneration: number | null = null;

export function configureClient(next: ClientBindings | null): void {
  bindings = next;
  unauthorizedGeneration = null;
}

function notifyUnauthorized(binding: ClientBindings, generation: number) {
  if (binding !== bindings || binding.getGeneration() !== generation || unauthorizedGeneration === generation) return;
  unauthorizedGeneration = generation;
  binding.onUnauthorized(generation);
}

export interface ProtectedOptions {
  query?: Query;
  signal: AbortSignal;
  expectedGeneration: number;
}

export async function requestProtected(
  path: string,
  options: ProtectedOptions,
): Promise<unknown> {
  return requestWithSession(path, options);
}

export interface MutationOptions {
  method: 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  expectedGeneration: number;
  signal?: AbortSignal;
  forbidden: 'caller' | 'global';
}

/** Las escrituras no se cancelan por abandonar una pantalla; sí al terminar la sesión. */
export function requestProtectedMutation(path: string, options: MutationOptions): Promise<unknown> {
  return requestWithSession(path, { ...options, signal: options.signal ?? new AbortController().signal });
}

async function requestWithSession(
  path: string,
  { query, signal, expectedGeneration, method = 'GET', body }: ProtectedOptions & { method?: 'GET' | 'POST' | 'PATCH' | 'DELETE'; body?: unknown },
): Promise<unknown> {
  if (!bindings) throw new ApiError('aborted');
  const b = bindings;
  const token = b.getToken();
  const sessionSignal = b.getSessionSignal();

  if (!token || b.getGeneration() !== expectedGeneration || signal.aborted || sessionSignal?.aborted) {
    throw new ApiError('aborted');
  }
  const expiresAt = b.getExpiresAt();
  if (expiresAt === null || expiresAt <= Date.now()) {
    notifyUnauthorized(b, expectedGeneration);
    throw new ApiError('aborted');
  }

  // Cancela si aborta cualquiera de las dos señales.
  const merged = new AbortController();
  const abort = () => merged.abort();
  signal.addEventListener('abort', abort, { once: true });
  sessionSignal?.addEventListener('abort', abort, { once: true });

  try {
    const result = await requestJson(path, {
      method,
      body,
      query,
      token,
      timezone: b.getTimezone() ?? undefined,
      signal: merged.signal,
    });
    if (b.getGeneration() !== expectedGeneration) throw new ApiError('aborted');
    return result;
  } catch (error) {
    if (b.getGeneration() !== expectedGeneration) throw new ApiError('aborted');
    if (error instanceof ApiError && error.kind === 'unauthorized') {
      notifyUnauthorized(b, expectedGeneration);
    }
    throw error;
  } finally {
    signal.removeEventListener('abort', abort);
    sessionSignal?.removeEventListener('abort', abort);
  }
}
