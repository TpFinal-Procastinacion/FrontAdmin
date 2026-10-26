import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { server } from '../msw/server';
import { demoCalls, demoHandler, simulatedDemoData } from '../msw/demographics-handlers';
import { analyticsCalls } from '../msw/analytics-handlers';
import { tcCalls } from '../msw/tasks-competencies-handlers';
import { renderApp, seedSession } from './renderApp';

const block = (name: string) => within(screen.getByRole('region', { name }));
async function open() {
  seedSession(); renderApp();
  await within(await screen.findByRole('region', { name: 'Edad promedio' })).findByText('24,0 años');
  await block('Género').findByRole('table');
}

describe('estados independientes de demografía con MSW', () => {
  it.each(['network', 'server'] as const)('retiene valor, hora y reintento local ante %s', async (failure) => {
    await open();
    const age = block('Edad promedio');
    const timestamp = age.getByText(/^Última consulta:/).textContent;
    server.use(demoHandler('age/average', {}, failure === 'network' ? { networkError: true } : { status: 503 }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await age.findByText(/Los datos pueden estar desactualizados/);
    expect(age.getByText('24,0 años')).toBeInTheDocument();
    expect(age.getByText(/^Última consulta:/).textContent).toBe(timestamp);
    if (failure === 'network') expect(age.getByRole('alert')).toHaveTextContent('No se pudo conectar.');
    const callsBefore = JSON.stringify({ demo: demoCalls, activity: analyticsCalls, tasks: tcCalls });
    server.use(demoHandler('age/average', { avg_age: 25 }));
    await userEvent.setup().click(age.getByRole('button', { name: 'Reintentar' }));
    await age.findByText('25,0 años');
    const snapshot = JSON.parse(callsBefore);
    expect(demoCalls.gender).toHaveLength(snapshot.demo.gender.length);
    expect(JSON.stringify(analyticsCalls)).toBe(JSON.stringify(snapshot.activity));
    expect(JSON.stringify(tcCalls)).toBe(JSON.stringify(snapshot.tasks));
    expect(age.queryByRole('alert')).not.toBeInTheDocument();
    expect(block('Género').getByRole('table')).toBeInTheDocument();
  });

  it.each([
    { body: { avg_age: 'abc' }, status: 200, message: 'No se pudo interpretar la respuesta' },
    { body: { detail: 'internal_field' }, status: 403, message: 'No tenés permiso para esta acción' },
    { body: { detail: 'internal_field' }, status: 422, message: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo' },
    { body: { detail: [{ loc: ['query', 'internal_field'], msg: 'invalid' }] }, status: 422, message: 'No se pudo consultar con estos filtros. Revisá la selección e intentá de nuevo' },
  ])('respuesta $status inválida o 4xx oculta datos anteriores', async ({ body, status, message }) => {
    await open();
    server.use(demoHandler('age/average', body, { status }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    const age = block('Edad promedio');
    await age.findByText(message);
    expect(age.queryByText('24,0 años')).not.toBeInTheDocument();
    expect(age.queryByText(/^Última consulta:/)).not.toBeInTheDocument();
    expect(age.queryByText(/internal_field/)).not.toBeInTheDocument();
    expect(block('Género').getByRole('table')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cerrar sesión' })).toBeInTheDocument();
  });

  it('sin éxito previo muestra solo error; el resto de las tres secciones carga', async () => {
    server.use(demoHandler('age/average', {}, { status: 500 }));
    seedSession(); renderApp();
    const age = within(await screen.findByRole('region', { name: 'Edad promedio' }));
    await age.findByRole('alert');
    expect(age.queryByText(/desactualizados|Última consulta|24,0/)).not.toBeInTheDocument();
    await block('Usuarios registrados').findByText('5');
    await block('Promedio de tareas registradas por usuario').findByText('0,6');
    await block('Género').findByRole('table');
  });

  it('un éxito vacío conserva su hora y su estado ante pérdida de conexión', async () => {
    server.use(demoHandler('gender', { labels: [], values: [], percentages: [] }));
    seedSession(); renderApp();
    const gender = within(await screen.findByRole('region', { name: 'Género' }));
    await gender.findByText('Todavía no hay usuarios sincronizados');
    const timestamp = gender.getByText(/^Última consulta:/).textContent;
    server.use(demoHandler('gender', {}, { networkError: true }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await gender.findByRole('alert');
    expect(gender.getByText('Todavía no hay usuarios sincronizados')).toBeInTheDocument();
    expect(gender.getByText(/^Última consulta:/).textContent).toBe(timestamp);
    expect(gender.queryByRole('table')).not.toBeInTheDocument();
  });

  it('cada bloque publica sin esperar a que terminen los otros', async () => {
    server.use(demoHandler('age/average', simulatedDemoData.age, { delayMs: 100 }), demoHandler('gender', simulatedDemoData.gender, { delayMs: 400 }));
    seedSession(); renderApp();
    await within(await screen.findByRole('region', { name: 'Edad promedio' })).findByText('24,0 años');
    expect(block('Género').getByRole('status')).toHaveTextContent('Consultando');
    await block('Género').findByRole('table');
  });
});
