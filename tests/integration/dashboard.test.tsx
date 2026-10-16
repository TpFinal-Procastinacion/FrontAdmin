import { StrictMode } from 'react';
import { render, screen, within, waitFor, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { routes } from '../../src/app/router';
import { SessionProvider } from '../../src/session/SessionProvider';
import { server } from '../msw/server';
import { ANALYTICS, analyticsCalls, analyticsHandler } from '../msw/analytics-handlers';
import { renderApp, seedSession } from './renderApp';

export const metric = (name: string) => within(screen.getByRole('region', { name }));
function open() { seedSession(); return renderApp(); }

describe('dashboard M1', () => {
  it('muestra conteo y consulta sin filtros', async () => {
    open();
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    expect(await metric('Usuarios registrados').findByText('5')).toBeInTheDocument();
    expect(analyticsCalls['users/total'][0].search).toBe('');
  });
  it('cero no se trata como error ni ausencia', async () => {
    server.use(analyticsHandler('users/total', { total_users: 0 })); open();
    expect(await screen.findByText('Todavía no hay usuarios registrados')).toBeInTheDocument();
    expect(metric('Usuarios registrados').getByText('0')).toBeInTheDocument();
  });
  it('respuesta inválida ofrece Reintentar y no inventa cero', async () => {
    server.use(analyticsHandler('users/total', {})); open();
    expect(await screen.findByText('No se pudo interpretar la respuesta')).toBeInTheDocument();
    const block = metric('Usuarios registrados');
    expect(block.queryByText('0')).not.toBeInTheDocument();
    server.use(analyticsHandler('users/total', { total_users: 7 }));
    await userEvent.setup().click(block.getByRole('button', { name: 'Reintentar' }));
    expect(await block.findByText('7')).toBeInTheDocument();
  });
  it('StrictMode conserva la señal de sesión y consulta una sola vez', async () => {
    seedSession();
    const router = createMemoryRouter(routes, { initialEntries: ['/'] });
    render(<StrictMode><SessionProvider><RouterProvider router={router} /></SessionProvider></StrictMode>);
    await screen.findByRole('region', { name: 'Usuarios registrados' });
    expect(await metric('Usuarios registrados').findByText('5')).toBeInTheDocument();
    await waitFor(() => expect(analyticsCalls['users/total']).toHaveLength(1));
  });
});

describe('estados y acciones por bloque', () => {
  it('muestra sincronización y una hora propia por éxito; Actualizar consulta todos los habilitados', async () => {
    open();
    await screen.findByRole('region', { name: 'Usuarios activos' });
    await metric('Usuarios registrados').findByText('5');
    await metric('Usuarios activos').findByText('1');
    expect(screen.getByText('Los datos se sincronizan desde la app cada 12 horas')).toBeInTheDocument();
    expect(metric('Usuarios registrados').getByText(/^Última consulta: \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}$/)).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(analyticsCalls['users/total']).toHaveLength(2));
    await waitFor(() => expect(analyticsCalls['users/active']).toHaveLength(2));
  });
  it('Reintentar afecta solo a su bloque; no espera al más lento', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    server.use(http.get(`${ANALYTICS}/users/total`, async () => { await gate; return HttpResponse.json({}, { status: 500 }); }));
    open(); await screen.findByRole('region', { name: 'Usuarios activos' });
    expect(await metric('Usuarios activos').findByText('1')).toBeInTheDocument();
    expect(metric('Usuarios registrados').getByRole('status')).toHaveTextContent('Consultando');
    release(); await metric('Usuarios registrados').findByRole('alert');
    server.use(analyticsHandler('users/total', { total_users: 7 }));
    await userEvent.setup().click(metric('Usuarios registrados').getByRole('button', { name: 'Reintentar' }));
    await metric('Usuarios registrados').findByText('7');
    expect(analyticsCalls['users/active']).toHaveLength(1);
  });
  it('red conserva el éxito y su hora; otro error lo oculta sin convertirlo en cero', async () => {
    open(); await screen.findByRole('region', { name: 'Usuarios registrados' });
    const block = metric('Usuarios registrados');
    await block.findByText('5');
    const time = block.getByText(/^Última consulta:/).textContent;
    server.use(http.get(`${ANALYTICS}/users/total`, () => HttpResponse.error()));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(await block.findByText('No se pudo conectar. Los datos pueden estar desactualizados')).toBeInTheDocument();
    expect(block.getByText('5')).toBeInTheDocument();
    expect(block.getByText(/^Última consulta:/).textContent).toBe(time);
    server.use(analyticsHandler('users/total', {}, 500));
    await userEvent.setup().click(block.getByRole('button', { name: 'Reintentar' }));
    await block.findByRole('alert');
    expect(block.queryByText('5')).not.toBeInTheDocument();
    expect(block.queryByText('0')).not.toBeInTheDocument();
  });
  it.each(['internal ETL Redis', [{ loc: ['query', 'period_key'], msg: 'internal APIAdmin' }]])('422 con detail %j usa mensaje propio en español', async (detail) => {
    server.use(analyticsHandler('users/total', { detail }, 422)); open();
    expect(await screen.findByText('No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo')).toBeInTheDocument();
    expect(document.body.textContent).not.toMatch(/ETL|Redis|APIAdmin/);
  });
  it('Actualizar omite el borrador inválido, conserva el error y consulta los otros bloques', async () => {
    open(); await screen.findByRole('region', { name: 'Usuarios activos' });
    const block = metric('Usuarios activos');
    await block.findByText('1');
    const user = userEvent.setup();
    await user.selectOptions(block.getByLabelText('Período de actividad'), 'day');
    await block.findByText('1');
    fireEvent.change(block.getByLabelText('Día'), { target: { value: '' } });
    const previousCount = analyticsCalls['users/active'].length;
    await user.click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(analyticsCalls['users/total']).toHaveLength(2));
    expect(analyticsCalls['users/active']).toHaveLength(previousCount);
    expect(block.getByLabelText('Día')).toHaveAttribute('aria-invalid', 'true');
    expect(block.getByRole('alert')).toHaveTextContent('Elegí una fecha');
  });
});

describe('dashboard M2', () => {
  it('inicia total y genera día/semana/mes desde controles; mantiene la definición provisional', async () => {
    open();
    await screen.findByRole('region', { name: 'Usuarios activos' });
    const block = metric('Usuarios activos');
    await block.findByText('1');
    expect(analyticsCalls['users/active'][0].searchParams.get('period')).toBe('total');
    expect(analyticsCalls['users/active'][0].searchParams.has('period_key')).toBe(false);
    const user = userEvent.setup();
    const period = block.getByLabelText('Período de actividad');
    await user.selectOptions(period, 'day');
    fireEvent.change(block.getByLabelText('Día'), { target: { value: '2026-01-02' } });
    await waitFor(() => expect(analyticsCalls['users/active'].at(-1)?.searchParams.get('period_key')).toBe('2026-01-02'));
    await user.selectOptions(period, 'week');
    fireEvent.change(block.getByLabelText('Fecha de la semana'), { target: { value: '2026-01-02' } });
    await waitFor(() => expect(analyticsCalls['users/active'].at(-1)?.searchParams.get('period_key')).toBe('2026-01'));
    expect(block.getByText('Semana 01 de 2026 (29/12/2025 al 04/01/2026)')).toBeInTheDocument();
    await user.selectOptions(period, 'month');
    fireEvent.change(block.getByLabelText('Mes'), { target: { value: '2026-01' } });
    await waitFor(() => expect(analyticsCalls['users/active'].at(-1)?.searchParams.get('period_key')).toBe('2026-01'));
    expect(block.getByText('Usuarios con actividad registrada por la app en el período')).toBeInTheDocument();
    expect(block.getByText(/calendario local del teléfono/)).toBeInTheDocument();
  });
  it('inválido conserva solo el resultado rotulado anterior y no consulta', async () => {
    open(); await screen.findByRole('region', { name: 'Usuarios activos' });
    const block = metric('Usuarios activos');
    await block.findByText('1');
    await userEvent.setup().selectOptions(block.getByLabelText('Período de actividad'), 'day');
    await block.findByText('1');
    const calls = analyticsCalls['users/active'].length;
    fireEvent.change(block.getByLabelText('Día'), { target: { value: '' } });
    expect(block.getByLabelText('Día')).toHaveAttribute('aria-invalid', 'true');
    expect(block.getByText(/Resultado anterior:/)).toBeInTheDocument();
    expect(analyticsCalls['users/active']).toHaveLength(calls);
  });
  it('un fallo M1 no impide el resultado M2', async () => {
    server.use(analyticsHandler('users/total', { detail: 'error' }, 500)); open();
    await screen.findByRole('region', { name: 'Usuarios activos' });
    expect(await metric('Usuarios activos').findByText('1')).toBeInTheDocument();
    expect(await metric('Usuarios registrados').findByRole('alert')).toHaveTextContent('El servidor tuvo un problema');
  });
});

describe('M5 no disponible por contrato', () => {
  it('explica el bloqueo sin valores, controles ni consultas aunque el backend ofrezca un payload', async () => {
    let queried = false;
    server.use(http.get(`${ANALYTICS}/registration-period`, () => {
      queried = true;
      return HttpResponse.json({ period: 'all', labels: ['2026-01'], values: [30], percentages: null });
    }));
    open();
    const region = await screen.findByRole('region', { name: 'Registros por mes de alta' });
    expect(within(region).getByText('No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona horaria')).toBeInTheDocument();
    expect(within(region).queryByRole('button')).not.toBeInTheDocument();
    expect(within(region).queryByRole('combobox')).not.toBeInTheDocument();
    expect(within(region).queryByRole('table')).not.toBeInTheDocument();
    expect(within(region).queryByText(/^Última consulta:/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await metric('Usuarios registrados').findByText('5');
    expect(queried).toBe(false);
  });
});

describe('M4 top de apps', () => {
  it('presenta las mismas parejas en barras y tabla, sin fusionar nombres repetidos', async () => {
    const long = 'Nombre completo de una aplicación muy largo que debe envolver sin truncarse';
    server.use(analyticsHandler('apps/top5', { labels: ['sin dato', long, 'sin dato', 'App D', 'App E'], values: [45.25, 20.5, 0, 0, 0], percentages: null }));
    open();
    const region = await screen.findByRole('region', { name: 'Top 5 de apps' });
    const block = within(region);
    const table = await block.findByRole('table', { name: /Top 5 de apps.*min por día de uso.*Todo el historial/ });
    const rows = within(table).getAllByRole('row');
    expect(rows).toHaveLength(6);
    expect(rows[1]).toHaveTextContent('No informado45,3');
    expect(rows[2]).toHaveTextContent(`${long}20,5`);
    expect(rows[3]).toHaveTextContent('No informado0');
    expect(block.getAllByText('No informado')).toHaveLength(4);
    expect(block.getAllByText(long)).toHaveLength(2);
    expect(block.getByText(/No incluye los días en que la app no se usó/)).toBeInTheDocument();
    expect(analyticsCalls['apps/top5'][0].search).toBe('');
    expect(block.queryByRole('combobox')).not.toBeInTheDocument();
    expect(region.textContent).not.toContain('%');
  });
  it('vacío es un éxito con hora propia y sin apps ficticias', async () => {
    server.use(analyticsHandler('apps/top5', { labels: [], values: [], percentages: null })); open();
    const region = await screen.findByRole('region', { name: 'Top 5 de apps' });
    const block = within(region);
    expect(await block.findByText('Todavía no hay datos de uso de apps')).toBeInTheDocument();
    expect(block.getByText(/^Última consulta:/)).toBeInTheDocument();
    expect(block.queryByRole('alert')).not.toBeInTheDocument();
    expect(block.queryByRole('table')).not.toBeInTheDocument();
  });
  it('cero en todas las apps es válido y Actualizar incluye las tres métricas', async () => {
    server.use(analyticsHandler('apps/top5', { labels: ['App A', 'App B'], values: [0, 0] })); open();
    const region = await screen.findByRole('region', { name: 'Top 5 de apps' });
    await within(region).findByRole('table');
    await metric('Usuarios registrados').findByText('5');
    await metric('Usuarios activos').findByText('1');
    expect(within(region).getAllByText('0 min')).toHaveLength(2);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(analyticsCalls['apps/top5']).toHaveLength(2));
    expect(analyticsCalls['users/total']).toHaveLength(2);
    expect(analyticsCalls['users/active']).toHaveLength(2);
  });
});

describe('M3 no disponible por contrato', () => {
  it('muestra la definición diaria con igual peso sin resultados, atajos ni consultas', async () => {
    let queried = false;
    server.use(http.get(`${ANALYTICS}/screen-time/age-range`, () => {
      queried = true;
      return HttpResponse.json({ age_range: '10-15', avg_minutes: 75 });
    }));
    open();
    const region = await screen.findByRole('region', { name: 'Tiempo de pantalla por rango de edad' });
    const block = within(region);
    expect(block.getByText('No disponible por ahora: el cálculo del promedio está en revisión')).toBeInTheDocument();
    expect(block.getByText(/mismo peso a cada persona/)).toBeInTheDocument();
    expect(block.queryByRole('button')).not.toBeInTheDocument();
    expect(block.queryByRole('spinbutton')).not.toBeInTheDocument();
    expect(block.queryByText('75')).not.toBeInTheDocument();
    expect(block.queryByText(/^Última consulta:/)).not.toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await metric('Usuarios registrados').findByText('5');
    expect(queried).toBe(false);
  });
});
