// Smoke test en Chrome real, con API SIMULADA. No certifica FastApi, SQL, CORS real ni un lector.
// Node 24; sin framework ni dependencias nuevas. Ejecutar desde FrontAdmin.
import { createServer as createHttpServer } from 'node:http';
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { createServer as createViteServer } from 'vite';

const root = process.cwd();
const browser = process.env.CHROME_PATH ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
if (!existsSync(browser)) throw new Error('Definí CHROME_PATH con la ruta de Chrome o Edge.');
const run = resolve(root, '.tools', `qa-002-${Date.now()}`);
await mkdir(run, { recursive: true });
const origin = 'http://127.0.0.1:18173';
const checks = [];
const requests = [];
let timezone = '';
let dev;
let chrome;
let socket;
let connection;
const pause = (ms) => new Promise((yes) => setTimeout(yes, ms));
async function until(fn, description) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try { const result = await fn(); if (result) return result; } catch { /* navegación/contexto iniciándose */ }
    await pause(100);
  }
  throw new Error(`Tiempo agotado: ${description}`);
}
function assert(name, condition, details = '') {
  checks.push({ name, passed: Boolean(condition), details });
  if (!condition) process.exitCode = 1;
}
const api = createHttpServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', origin);
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type, X-Client-Timezone');
  if (req.method === 'OPTIONS') { res.writeHead(204).end(); return; }
  const url = new URL(req.url, 'http://localhost');
  res.setHeader('Content-Type', 'application/json');
  const send = (data, status = 200) => { res.writeHead(status).end(JSON.stringify(data)); };
  if (url.pathname.endsWith('/auth/login')) {
    let body = ''; for await (const chunk of req) body += chunk;
    timezone = JSON.parse(body).timezone;
    send({ access_token: 'qa-002-simulated-token', token_type: 'bearer', expires_at: Date.now() + 3_600_000 });
    return;
  }
  const authenticated = req.headers.authorization === 'Bearer qa-002-simulated-token';
  if (!authenticated) { send({}, 401); return; }
  if (url.pathname.endsWith('/admins/me')) {
    send({ admin_id: 1, username: 'qa', email: 'qa@example.com', rol: 'SUPERADMIN', is_active: true }); return;
  }
  requests.push({ path: url.pathname, query: url.search, authenticated, sessionTimezone: req.headers['x-client-timezone'] === timezone });
  if (url.pathname.endsWith('/users/total')) send({ total_users: 12345 });
  else if (url.pathname.endsWith('/users/active')) {
    const period = url.searchParams.get('period');
    send(period === 'total' ? { active_users: 7 } : { active_users: 7, period, period_key: url.searchParams.get('period_key') });
  } else if (url.pathname.endsWith('/apps/top5')) send({
    labels: ['Aplicación de nombre muy largo para comprobar que se puede leer completa sin desbordes', 'sin dato', 'sin dato'],
    values: [45.25, 0, 0], percentages: null,
  });
  else send({}, 404);
});

try {
  await new Promise((yes, no) => { api.once('error', no); api.listen(0, '127.0.0.1', yes); });
  process.env.VITE_API_BASE_URL = `http://127.0.0.1:${api.address().port}`;
  dev = await createViteServer({ root, server: { host: '127.0.0.1', port: 18173, strictPort: true } });
  await dev.listen();
  const profile = resolve(run, 'profile');
  chrome = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const activePort = await until(async () => (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/), 'Chrome');
  socket = new WebSocket(`ws://127.0.0.1:${activePort[0]}${activePort[1]}`);
  await new Promise((yes, no) => { socket.addEventListener('open', yes, { once: true }); socket.addEventListener('error', no, { once: true }); });
  const pending = new Map(); let nextId = 0;
  socket.addEventListener('message', ({ data }) => {
    const message = JSON.parse(data);
    const call = pending.get(message.id);
    if (!call) return;
    pending.delete(message.id);
    if (message.error) call.no(new Error(message.error.message)); else call.yes(message.result);
  });
  connection = (method, params = {}, sessionId) => new Promise((yes, no) => {
    const id = ++nextId;
    pending.set(id, { yes, no });
    socket.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
  });
  const target = await connection('Target.createTarget', { url: 'about:blank' });
  const { sessionId } = await connection('Target.attachToTarget', { targetId: target.targetId, flatten: true });
  const command = (method, params) => connection(method, params, sessionId);
  const evaluate = async (expression) => {
    const result = await command('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.text);
    return result.result.value;
  };
  const key = async (value, code, virtualKeyCode) => {
    await command('Input.dispatchKeyEvent', { type: 'keyDown', key: value, code, windowsVirtualKeyCode: virtualKeyCode, ...(value === 'Enter' ? { text: '\r', unmodifiedText: '\r' } : {}) });
    await command('Input.dispatchKeyEvent', { type: 'keyUp', key: value, code, windowsVirtualKeyCode: virtualKeyCode });
  };
  await command('Page.enable'); await command('Network.enable');
  await command('Page.navigate', { url: origin });
  await until(() => evaluate('Boolean(document.querySelector("input[name=username]"))'), 'login');
  await evaluate(`(() => {
    const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set;
    for (const [name, value] of [['username', 'qa'], ['password', 'simulated-password']]) {
      const input = document.querySelector('input[name=' + name + ']');
      set.call(input, value); input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    document.querySelector('form').requestSubmit();
  })()`);
  await until(() => evaluate('document.querySelectorAll("section").length === 5 && Boolean(document.querySelector("table"))'), 'dashboard con cinco bloques');
  for (const width of [320, 768, 1280]) {
    await command('Emulation.setDeviceMetricsOverride', { width, height: 960, deviceScaleFactor: 1, mobile: false });
    await evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))');
    const layout = await evaluate(`(() => {
      const viewport = document.documentElement.clientWidth;
      const overflowing = [...document.querySelectorAll('main *')].filter(el => {
        const rect = el.getBoundingClientRect();
        return rect.width > 0 && getComputedStyle(el).position !== 'absolute' && (rect.right > viewport + 1 || rect.left < -1);
      }).map(el => el.tagName + '.' + el.className);
      return { viewport, scrollWidth: document.documentElement.scrollWidth, overflowing };
    })()`);
    assert(`Sin desborde horizontal a ${width}px`, layout.scrollWidth <= layout.viewport && layout.overflowing.length === 0, layout);
    const metrics = await command('Page.getLayoutMetrics');
    const screenshot = await command('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { x: 0, y: 0, width, height: metrics.cssContentSize.height, scale: 1 } });
    await writeFile(resolve(run, `dashboard-${width}.png`), Buffer.from(screenshot.data, 'base64'));
  }
  await command('Emulation.setDeviceMetricsOverride', { width: 320, height: 960, deviceScaleFactor: 1, mobile: false });
  await evaluate('window.scrollTo(0, 0); document.activeElement.blur()');
  let menuFocused = false;
  for (let n = 0; n < 15 && !menuFocused; n++) {
    await key('Tab', 'Tab', 9);
    menuFocused = await evaluate('document.activeElement.textContent === "Menú"');
  }
  assert('Menú alcanzable con Tab', menuFocused);
  await key('Enter', 'Enter', 13);
  assert('Menú abre con Enter', await until(() => evaluate('document.activeElement.getAttribute("aria-expanded") === "true"'), 'abrir Menú con Enter'));
  await key('Escape', 'Escape', 27);
  assert('Escape cierra y devuelve foco a Menú', await evaluate('document.activeElement.textContent === "Menú" && document.activeElement.getAttribute("aria-expanded") === "false"'));
  assert('Foco visible de teclado', await evaluate('getComputedStyle(document.activeElement).outlineStyle !== "none" && parseFloat(getComputedStyle(document.activeElement).outlineWidth) > 0'));
  let refreshFocused = false;
  for (let n = 0; n < 12 && !refreshFocused; n++) {
    await key('Tab', 'Tab', 9);
    refreshFocused = await evaluate('document.activeElement.textContent === "Actualizar"');
  }
  assert('Actualizar alcanzable con Tab', refreshFocused);
  const before = requests.length;
  await key('Enter', 'Enter', 13);
  await until(() => requests.length >= before + 3, 'Actualizar por teclado');
  assert('Actualizar por teclado consulta los tres bloques', requests.length === before + 3);
  await key('Tab', 'Tab', 9);
  assert('Selector de período accesible con Tab', await evaluate('document.activeElement.tagName === "SELECT"'));
  await key('ArrowDown', 'ArrowDown', 40);
  await until(() => evaluate('Boolean(document.querySelector("input[type=date]"))'), 'selector Día por teclado');
  await key('Tab', 'Tab', 9);
  assert('Calendario accesible con Tab', await evaluate('document.activeElement.type === "date"'));
  await until(() => evaluate('!document.querySelector("main").textContent.includes("Consultando")'), 'consultas terminadas');
  const previous = await evaluate('document.querySelector("section").textContent');
  await command('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  await evaluate('[...document.querySelectorAll("button")].find(el => el.textContent === "Actualizar").click()');
  await until(() => evaluate('document.querySelector("section").textContent.includes("desactualizados")'), 'aviso offline');
  const stale = await evaluate('document.querySelector("section").textContent');
  assert('Sin conexión conserva valor y hora', stale.includes('12.345') && stale.slice(stale.indexOf('Última consulta:')) === previous.slice(previous.indexOf('Última consulta:')));
  assert('Sin conexión conserva la sesión', await evaluate('sessionStorage.getItem("frontadmin.session.v1") !== null'));
  await command('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
  assert('M3/M5 no emiten consultas', !requests.some(req => /age-range|registration-period/.test(req.path)));
  assert('Solicitudes llevan autenticación y zona de sesión', requests.every(req => req.authenticated && req.sessionTimezone));
  await evaluate('[...document.querySelectorAll("button")].find(el => el.textContent === "Cerrar sesión").click()');
  await until(() => evaluate('Boolean(document.querySelector("input[name=username]"))'), 'logout');
  assert('Logout elimina resultados y credencial', await evaluate('document.querySelectorAll("section").length === 0 && sessionStorage.length === 0 && localStorage.length === 0'));
} catch (error) {
  assert('Ejecución completa', false, error.message);
} finally {
  const report = { mode: 'Navegador real + API simulada, sin evidencia FastApi/SQL/Redis/lector', date: new Date().toISOString(), checks, requests };
  await writeFile(resolve(run, 'report.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ report: resolve(run, 'report.json'), checks }, null, 2));
  if (connection && socket?.readyState === WebSocket.OPEN) {
    await Promise.race([connection('Browser.close').catch(() => {}), pause(2000)]);
  }
  socket?.close();
  if (chrome && chrome.exitCode === null) chrome.kill();
  await dev?.close();
  api.closeAllConnections();
  await new Promise((yes) => api.close(yes));
}
