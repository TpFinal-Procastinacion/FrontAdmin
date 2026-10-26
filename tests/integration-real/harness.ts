import { apiErrorFromResponse, ApiError } from '../../src/api/errors';
import { parseAdminResponse } from '../../src/api/adapters/admins';

export interface HarnessConfig { baseUrl: string; username: string; password: string }
export function readHarnessConfig(env: Record<string, string | undefined> = import.meta.env): HarnessConfig | null {
  if (env.E2E_ALLOW_MUTATIONS !== '1' || !env.E2E_TEST_API_URL || !env.E2E_SUPERADMIN_USER || !env.E2E_SUPERADMIN_PASSWORD) return null;
  const url = new URL(env.E2E_TEST_API_URL);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password || url.search || url.hash) throw new Error('URL de pruebas inválida');
  return { baseUrl: env.E2E_TEST_API_URL.replace(/\/$/, ''), username: env.E2E_SUPERADMIN_USER, password: env.E2E_SUPERADMIN_PASSWORD };
}
export interface RealResult { status: number; data?: unknown; error?: ApiError; secretInput: boolean }
export interface DisposableAccount { username: string; readonly password: string }
export function redactReport(value: unknown, secrets: readonly string[] = []): string {
  let text = JSON.stringify(value, (key, entry) => /password|token|authorization|input|msg|ctx/i.test(key) ? '[omitido]' : entry) ?? '';
  for (const secret of secrets) if (secret) text = text.replaceAll(secret, '[omitido]');
  return text;
}

/** Solo se instancia tras habilitación explícita; nunca usa cuentas preexistentes como objetivos. */
export function createDisposableHarness(config: HarnessConfig, options: { fetcher?: typeof fetch; runId?: string } = {}) {
  const fetcher = options.fetcher ?? fetch;
  const runId = options.runId ?? crypto.randomUUID().replaceAll('-', '');
  if (!/^[a-f0-9]{8,64}$/.test(runId)) throw new Error('Identificador de corrida inválido');
  const prefix = `e2e005_${runId}_`;
  const registered = new Set<string>();
  const secrets = new Set<string>([config.password]);
  let rootToken: string | null = null;
  let sequence = 0;

  async function call(path: string, method = 'GET', body?: unknown, token?: string, base = config.baseUrl): Promise<RealResult> {
    let response: Response;
    try {
      response = await fetcher(`${base}${path}`, { method, headers: { ...(token ? { Authorization: `Bearer ${token}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), 'X-Client-Timezone': 'UTC' }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15_000) });
    } catch { return { status: 0, error: new ApiError('network'), secretInput: false }; }
    let data: unknown;
    try { data = await response.json(); } catch { return { status: response.status, error: new ApiError('invalidResponse'), secretInput: false }; }
    if (response.ok) return { status: response.status, data, secretInput: false };
    const detail = data && typeof data === 'object' && 'detail' in data ? data.detail : null;
    const secretInput = Array.isArray(detail) && detail.some((entry) => entry && typeof entry === 'object' && 'input' in entry);
    return { status: response.status, error: apiErrorFromResponse(response.status, data), secretInput };
  }
  async function authenticate(username: string, password: string, base = config.baseUrl): Promise<string> {
    secrets.add(password);
    const result = await call('/api/admin/auth/login', 'POST', { username, password, timezone: 'UTC' }, undefined, base);
    const data = result.data;
    if (result.status !== 200 || !data || typeof data !== 'object' || !('access_token' in data) || typeof data.access_token !== 'string') throw new Error('No se pudo autenticar la cuenta de pruebas');
    secrets.add(data.access_token);
    return data.access_token;
  }
  async function rootRequest(path: string, method = 'GET', body?: unknown) {
    rootToken ??= await authenticate(config.username, config.password);
    return call(path, method, body, rootToken);
  }
  function owns(account: DisposableAccount) {
    if (!account.username.startsWith(prefix) || !registered.has(account.username) || account.username === config.username) throw new Error('Cuenta fuera de la corrida; no se modifica');
  }
  async function createAccount(password: string = crypto.randomUUID()): Promise<DisposableAccount> {
    const username = `${prefix}${++sequence}`;
    secrets.add(password);
    const result = await rootRequest('/api/admin/admins', 'POST', { username, password, email: `${username}@example.test` });
    if (result.status !== 200 && result.status !== 201) throw new Error('No se pudo crear una cuenta descartable');
    // Una respuesta de creación confirmada registra el nombre; la limpieza revalida rol e identidad.
    registered.add(username);
    const profile = parseAdminResponse(result.data);
    if (profile.rol !== 'Admin' || profile.username !== username) throw new Error('La cuenta creada no cumple el contrato de pruebas');
    return Object.defineProperty({ username }, 'password', { value: password, enumerable: false }) as DisposableAccount;
  }
  async function login(account: DisposableAccount, base = config.baseUrl) {
    owns(account);
    const token = await authenticate(account.username, account.password, base);
    return {
      request: (path: '/api/admin/admins/me' | '/api/admin/admins/me/password', method: 'GET' | 'PATCH' = 'GET', body?: unknown) => {
        if (body && typeof body === 'object') for (const [field, value] of Object.entries(body)) if (/password/i.test(field) && typeof value === 'string') secrets.add(value);
        return call(path, method, body, token, base);
      },
      toJSON: () => ({ account: account.username }),
    };
  }
  async function removeAccount(account: DisposableAccount) {
    owns(account);
    const path = `/api/admin/admins/${encodeURIComponent(account.username)}`;
    const lookup = await rootRequest(path);
    if (lookup.status === 404) { registered.delete(account.username); return; }
    if (lookup.status !== 200) throw new Error('No se pudo verificar la limpieza de la cuenta');
    const current = parseAdminResponse(lookup.data);
    if (current.rol !== 'Admin' || current.username !== account.username) throw new Error('Limpieza rechazada: identidad o rol protegido');
    const removed = await rootRequest(path, 'DELETE');
    if (removed.status !== 200 && removed.status !== 204 && removed.status !== 404) throw new Error('No se pudo limpiar la cuenta de la corrida');
    registered.delete(account.username);
  }
  async function cleanup() {
    for (const username of [...registered]) await removeAccount({ username, password: '' });
  }
  /** 006: lecturas generales; escrituras limitadas a cuentas registradas y revalidadas. */
  const listAccounts = () => rootRequest('/api/admin/admins');
  async function readAccount(account: DisposableAccount) { owns(account); return rootRequest(`/api/admin/admins/${encodeURIComponent(account.username)}`); }
  async function updateAccount(account: DisposableAccount, body: { email?: string; is_active?: boolean; password?: string }) {
    owns(account);
    if (Object.keys(body).some(key => !['email', 'is_active', 'password'].includes(key))) throw new Error('Campo fuera del alcance de pruebas');
    const current = await readAccount(account);
    if (current.status !== 200 || parseAdminResponse(current.data).rol !== 'Admin' || parseAdminResponse(current.data).username !== account.username) throw new Error('Objetivo no verificado');
    if (body.password) secrets.add(body.password);
    return rootRequest(`/api/admin/admins/${encodeURIComponent(account.username)}`, 'PATCH', body);
  }
  return { runId, createAccount, login, removeAccount, cleanup, listAccounts, readAccount, updateAccount, registeredUsernames: () => [...registered], report: (value: unknown) => redactReport(value, [...secrets]) };
}

export const profileRealConfig = readHarnessConfig();
