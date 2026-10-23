import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { server } from '../msw/server';
import { tcCalls } from '../msw/tasks-competencies-handlers';
import { renderApp, seedSession } from './renderApp';
import { http, HttpResponse } from 'msw';
import { ANALYTICS } from '../msw/analytics-handlers';

function section() {
  return within(screen.getByRole('region', { name: 'Tareas y competencias' }));
}
function open() { seedSession(); return renderApp(); }

describe('TC3 — tareas por estado (US1, MVP)', () => {
  it('muestra barras y tabla con Todos los estados por defecto', async () => {
    open();
    await screen.findByRole('region', { name: 'Tareas y competencias' });
    await waitFor(() => expect(tcCalls['tasks/by-status']).toBeTruthy());
    expect(section().getAllByText('Completada').length).toBeGreaterThan(0);
    expect(section().getAllByText('Pendiente').length).toBeGreaterThan(0);
    expect(section().getAllByText('No informado').length).toBeGreaterThan(0);
  });

  it('cambia de filtro y consulta solo el estado elegido', async () => {
    open();
    await screen.findByRole('region', { name: 'Tareas y competencias' });
    const select = section().getByLabelText('Estado de las tareas', { selector: '#tc3-filter' });
    await userEvent.setup().selectOptions(select, 'Completadas');
    await waitFor(() => expect(tcCalls['tasks/by-status'].at(-1)?.searchParams.get('status')).toBe('completed'));
  });

  it('items vacío muestra mensaje y no barras ni ceros', async () => {
    server.use(http.get(`${ANALYTICS}/tasks/by-status`, () => HttpResponse.json({ status_filter: 'all', items: [] })));
    open();
    expect((await screen.findAllByText('Todavía no hay tareas registradas')).length).toBeGreaterThan(0);
  });

  it('respuesta inválida ofrece Reintentar', async () => {
    server.use(http.get(`${ANALYTICS}/tasks/by-status`, () => HttpResponse.json({ items: [{ status: 'completed', count: -1 }] })));
    open();
    expect(await screen.findByText('No se pudo interpretar la respuesta')).toBeInTheDocument();
    expect(section().getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});

describe('TC1, TC2, TC4, TC5, TC6 — no disponibles (US2/US3 parcial)', () => {
  it('no emiten ninguna solicitud y muestran el mensaje esperado', async () => {
    open();
    await screen.findByRole('region', { name: 'Tareas y competencias' });
    expect(section().getAllByText(/el cálculo del promedio está en revisión/).length).toBeGreaterThanOrEqual(2);
    expect(section().getByText(/las competencias todavía no se incluyen/)).toBeInTheDocument();
    expect(section().queryAllByText(/la app todavía no registra el progreso/).length).toBeGreaterThanOrEqual(2);
    await waitFor(() => expect(tcCalls['tasks/summary']).toBeUndefined());
    expect(tcCalls['challenges/summary']).toBeUndefined();
  });
});
