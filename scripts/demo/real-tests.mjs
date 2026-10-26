// Pruebas HTTP reales y suite de integración. Solo permite el entorno aislado creado por prepare.py.
import { readFile, writeFile } from 'node:fs/promises';
import { spawn } from 'node:child_process';
import { resolve } from 'node:path';

const front = resolve(import.meta.dirname, '../..');
const local = resolve(front, '.tools/demo-local');
const config = JSON.parse(await readFile(resolve(local, 'config.json'), 'utf8'));
if (config.instance !== 'tp-procras-local-demo-v1' || config.env.POSTGRES_DB !== 'panel_demo_20261025' || config.env.POSTGRES_HOST !== '127.0.0.1') throw new Error('No es la base local de muestra; no se habilitan mutaciones');
if (config.access_needs_update) throw new Error('La contraseña se cambió desde el panel: ejecutar -Paso ActualizarAcceso antes de repetir la suite real');
const base = 'http://127.0.0.1:8000';
const origin = 'http://127.0.0.1:5173';
const secrets = [config.superadmin.password];
const checks = [];
const owned = new Set();
let token;
const prefix = `demo_prueba_${crypto.randomUUID().replaceAll('-', '').slice(0, 16)}_`;
function check(name, passed, details = '') { checks.push({ name, passed: Boolean(passed), details }); }
async function request(path, { method = 'GET', body, credential = token } = {}) {
  const response = await fetch(base + path, { method, headers: { Origin: origin, 'X-Client-Timezone': 'America/Argentina/Buenos_Aires', ...(credential ? { Authorization: `Bearer ${credential}` } : {}), ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}) }, ...(body !== undefined ? { body: JSON.stringify(body) } : {}), signal: AbortSignal.timeout(15000) });
  let data; try { data = await response.json(); } catch { /* se comprueba el estado/cuerpo sin imprimir respuestas privadas */ }
  return { status: response.status, data, cors: response.headers.get('Access-Control-Allow-Origin') };
}
async function login(username, password) {
  const result = await request('/api/admin/auth/login', { method: 'POST', body: { username, password, timezone: 'America/Argentina/Buenos_Aires' }, credential: '' });
  if (result.status !== 200 || typeof result.data?.access_token !== 'string') throw new Error('No se pudo autenticar una cuenta local de prueba');
  secrets.push(result.data.access_token, password); return result.data.access_token;
}
function clean(text) { for (const secret of secrets) if (secret) text = text.replaceAll(secret, '[omitido]'); return text; }
const target = name => `/api/admin/admins/${encodeURIComponent(name)}`;
async function create(suffix) {
  const username = prefix + suffix; const password = crypto.randomUUID(); secrets.push(password);
  const absent = await request(target(username)); if (absent.status !== 404) throw new Error('El nombre descartable ya existe; no se modifica');
  owned.add(username);
  const result = await request('/api/admin/admins', { method: 'POST', body: { username, password, email: `${username}@example.test` } });
  check('Crear cuenta Admin descartable', result.status === 201 && result.data?.username === username && result.data?.rol === 'Admin');
  if (result.status !== 201) throw new Error('No se confirmó la creación descartable');
  return { username, password };
}
try {
  const health = await request('/health', { credential: '' }); check('FastAPI responde health', health.status === 200 && health.data?.status === 'ok');
  token = await login(config.superadmin.username, config.superadmin.password);
  const me = await request('/api/admin/admins/me'); check('Login real y rol SUPERADMIN de PostgreSQL', me.status === 200 && me.data?.rol === 'SUPERADMIN');
  for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
    const response = await fetch(base + '/api/admin/admins', { method: 'OPTIONS', headers: { Origin: origin, 'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': 'authorization,content-type,x-client-timezone' }, signal: AbortSignal.timeout(15000) });
    check(`CORS real ${method}`, response.ok && response.headers.get('Access-Control-Allow-Origin') === origin && response.headers.get('Access-Control-Allow-Methods')?.includes(method));
  }
  for (const [path, validate] of [
    ['users/total', data => data?.total_users === 10],
    ['users/active?period=total', data => data?.active_users === 7],
    ['apps/top5', data => Array.isArray(data?.labels) && data.labels.length === 5],
    ['tasks/by-status?status=all', data => Array.isArray(data?.items)],
    ['gender', data => Array.isArray(data?.percentages) && data.percentages.reduce((sum, value) => sum + value, 0) === 100],
    ['age/average', data => Number(data?.avg_age) === 24],
    ['tasks/summary?status=all', data => data?.avg_tasks_per_user === 3 && data?.avg_completed_tasks_per_user === 1.5 && data?.status_filter === 'all'],
    ['tasks/summary?status=completed', data => data?.avg_tasks_per_user === 3 && data?.avg_completed_tasks_per_user === 1.5 && data?.status_filter === 'completed'],
    ['tasks/summary?status=not-completed', data => data?.avg_tasks_per_user === 3 && data?.avg_completed_tasks_per_user === 1.5 && data?.status_filter === 'not-completed'],
    ['country', data => data?.labels?.length === 2 && data.labels.every((label, i) =>
      label === 'Argentina' ? data.values[i] === 7 && data.percentages[i] === 70 : label === 'Chile' && data.values[i] === 3 && data.percentages[i] === 30)],
    ['country?country=Chile', data => JSON.stringify(data) === JSON.stringify({ labels: ['Chile'], values: [3], percentages: [30] })],
  ]) { const result = await request('/api/admin/analytics/' + path); check(`Analítica real: ${path}`, result.status === 200 && result.cors === origin && validate(result.data)); }
  const before = await request('/api/admin/admins'); const preserved = before.data.map(account => account.username);
  const account = await create('admin'); const victim = await create('objetivo'); const adminToken = await login(account.username, account.password);
  for (const [method, path, body] of [
    ['GET', '/api/admin/admins', undefined], ['GET', target(victim.username), undefined],
    ['POST', '/api/admin/admins', { username: prefix + 'no_autorizado', password: crypto.randomUUID() }],
    ['PATCH', target(victim.username), { is_active: false }], ['DELETE', target(victim.username), undefined],
  ]) { const result = await request(path, { method, body, credential: adminToken }); check(`Admin sin permisos: ${method}`, result.status === 403 || result.status === 422); }
  // Si el backend cometiera un fallo de permisos al crear, la limpieza sigue acotada al nombre generado.
  owned.add(prefix + 'no_autorizado');
  const victimAfter = await request(target(victim.username)); check('Las solicitudes sin permiso no modifican el objetivo', victimAfter.status === 200 && victimAfter.data?.is_active === true);
  const email = `${account.username}.nuevo@example.test`;
  check('Cambiar email propio real', (await request('/api/admin/admins/me', { method: 'PATCH', body: { email }, credential: adminToken })).status === 200);
  check('Email propio persistido en PostgreSQL', (await request(target(account.username))).data?.email === email);
  const next = crypto.randomUUID(); secrets.push(next);
  check('Restablecer contraseña de Admin', (await request(target(account.username), { method: 'PATCH', body: { password: next } })).status === 200);
  const resetToken = await login(account.username, next); check('Login con contraseña restablecida', Boolean(resetToken));
  check('Desactivar Admin', (await request(target(account.username), { method: 'PATCH', body: { is_active: false } })).status === 200);
  const inactiveLogin = await request('/api/admin/auth/login', { method: 'POST', body: { username: account.username, password: next, timezone: 'America/Argentina/Buenos_Aires' }, credential: '' }); check('Cuenta inactiva no abre una sesión nueva', inactiveLogin.status === 401);
  const previousToken = await request('/api/admin/analytics/users/total', { credential: adminToken }); check('Limitación PE-2 observada (sesión previa tras desactivar)', previousToken.status === 200, 'El servidor actual conserva la sesión anterior; la UI advierte esta limitación');
  check('Reactivar Admin', (await request(target(account.username), { method: 'PATCH', body: { is_active: true } })).status === 200);
  const deleted = await request(target(account.username), { method: 'DELETE' }); check('Eliminar cuenta real devuelve el objetivo correcto', deleted.status === 200 && deleted.data?.deleted === account.username);
  check('Cuenta eliminada deja de tener perfil', (await request('/api/admin/admins/me', { credential: resetToken })).status === 404);
  const invalid = await request('/api/admin/admins', { method: 'POST', body: { username: prefix + 'invalido', password: 'x' } });
  const exposesInput = Array.isArray(invalid.data?.detail) && invalid.data.detail.some(error => error.loc?.includes('password') && Object.hasOwn(error, 'input'));
  check('PE-1: la validación no expone la contraseña recibida', invalid.status === 422 && !exposesInput, exposesInput ? 'Fallo conocido del backend: incluye input secreto; no se imprime el valor' : '');
  const auth = await request('/api/admin/analytics/users/total', { credential: '' }); check('Sin sesión no se leen analíticas', auth.status === 401);
  for (const username of preserved) check(`Cuenta preexistente conservada: ${username}`, (await request(target(username))).status === 200);
} finally {
  for (const username of owned) {
    if (!username.startsWith(prefix) || username === config.superadmin.username) throw new Error('Limpieza fuera de la corrida bloqueada');
    const account = await request(target(username));
    if (account.status === 404) continue;
    if (account.status !== 200 || account.data?.rol !== 'Admin' || account.data?.username !== username) { check('Limpieza segura de cuenta descartable', false, 'Identidad o rol inesperado; no se elimina'); continue; }
    const deleted = await request(target(username), { method: 'DELETE' }); check('Limpieza de cuenta descartable', deleted.status === 200 && deleted.data?.deleted === username);
  }
  await writeFile(resolve(local, 'http-real.json'), clean(JSON.stringify({ recordedAt: new Date().toISOString(), source: 'FastAPI + PostgreSQL + Redis reales; datos de muestra identificados', checks }, null, 2)));
}
const environment = { ...process.env, E2E_ALLOW_MUTATIONS: '1', E2E_TEST_API_URL: base, E2E_SUPERADMIN_USER: config.superadmin.username, E2E_SUPERADMIN_PASSWORD: config.superadmin.password, E2E_PANEL_ORIGIN: origin, RUN_REAL_DEMOGRAPHICS: '1', REAL_API_BASE_URL: base, REAL_API_TOKEN: token, REAL_PANEL_ORIGIN: origin, REAL_DEMO_REFERENCE: '1', REAL_DEMO_EMPTY: '0', REAL_DEMO_COLD_CACHE: '0' };
const child = spawn(process.execPath, [resolve(front, 'node_modules/vitest/vitest.mjs'), 'run', '--project', 'integration-real', '--maxWorkers=1', '--minWorkers=1', '--reporter=json', '--outputFile=.tools/demo-local/vitest-real.json'], { cwd: front, env: environment, windowsHide: true });
let output = '';
child.stdout.on('data', chunk => { output += chunk; }); child.stderr.on('data', chunk => { output += chunk; });
const code = await new Promise((resolveCode, reject) => { child.on('error', reject); child.on('exit', resolveCode); });
await writeFile(resolve(local, 'vitest-real.log'), clean(output));
const result = JSON.parse(await readFile(resolve(local, 'vitest-real.json'), 'utf8'));
const summary = { httpPassed: checks.filter(check => check.passed).length, httpFailed: checks.filter(check => !check.passed), vitestPassed: result.numPassedTests, vitestFailed: result.numFailedTests, vitestSkipped: result.numPendingTests };
await writeFile(resolve(local, 'summary.json'), clean(JSON.stringify(summary, null, 2)));
console.log(clean(JSON.stringify(summary, null, 2)));
process.exitCode = code || (summary.httpFailed.length ? 1 : 0);
