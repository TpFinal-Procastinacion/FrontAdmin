import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { renderApp, seedSession } from './renderApp';
import { server } from '../msw/server';
import { ANALYTICS, analyticsCalls, eventsFixture } from '../msw/analytics-handlers';

async function open() { seedSession(); renderApp(); return within(await screen.findByRole('region', { name: 'Qué pasó en la app' })); }
function response(data: object) {
  server.use(http.get(`${ANALYTICS}/events/summary`, ({ request }) => HttpResponse.json({ ...data, timezone: request.headers.get('X-Client-Timezone') ?? 'UTC' })));
}
describe('historial de eventos conectado al panel', () => {
  it('explica los eventos y muestra conteos, fecha y usuario', async () => {
    const block = await open();
    expect(await block.findByText('usuario-ejemplo', { exact: false })).toBeInTheDocument();
    expect(block.getAllByText('Racha perdida')).toHaveLength(2);
    expect(block.getByText(/detectar interrupciones/)).toBeInTheDocument();
    expect(block.getByText('Eventos registrados').nextElementSibling).toHaveTextContent('3');
    expect(block.getByText('Usuarios con eventos').nextElementSibling).toHaveTextContent('2');
    await userEvent.setup().click(block.getByText('Ver cantidad por día'));
    expect(block.getByRole('table')).toHaveTextContent('16/11/2026');
  });
  it('cambia período y el botón global vuelve a consultar', async () => {
    const block = await open(); await block.findByText(/Última consulta de eventos/);
    await userEvent.setup().selectOptions(block.getByLabelText('Período de eventos'), '7');
    await waitFor(() => expect(analyticsCalls['events/summary'].at(-1)?.searchParams.get('days')).toBe('7'));
    await block.findByText(/Última consulta de eventos/);
    const count = analyticsCalls['events/summary'].length;
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(analyticsCalls['events/summary']).toHaveLength(count + 1));
  });
  it('distingue un período vacío de un historial sin conectar', async () => {
    response({ ...eventsFixture, total_events: 0, users: 0, groups: 0, by_type: [], by_day: [], recent: [] });
    const block = await open();
    expect(await block.findByText('Todavía no hay eventos en este período')).toBeInTheDocument();
    response({ ...eventsFixture, available: false });
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(await block.findByText('El historial todavía no está conectado')).toBeInTheDocument();
  });
  it('permite entender el panel con ejemplos explícitos sin cambiar los datos reales', async () => {
    response({ ...eventsFixture, available: false });
    const block = await open();
    await block.findByText('El historial todavía no está conectado');
    await userEvent.setup().click(block.getByRole('button', { name: 'Ver ejemplo' }));
    expect(block.getByText('Ejemplo ilustrativo · datos ficticios')).toBeInTheDocument();
    expect(block.getByText('Eventos registrados').nextElementSibling).toHaveTextContent('3');
    expect(block.getByText('Usuarios con eventos').nextElementSibling).toHaveTextContent('1');
    await userEvent.setup().click(block.getByRole('button', { name: 'Volver a datos reales' }));
    expect(block.getByText('El historial todavía no está conectado')).toBeInTheDocument();
  });
  it('un fallo no se presenta como cero y permite reintentar', async () => {
    response({}); const block = await open();
    expect(await block.findByRole('alert')).toHaveTextContent('No se pudo consultar');
    expect(block.queryByText('Eventos registrados')).not.toBeInTheDocument();
    server.resetHandlers();
    await userEvent.setup().click(block.getByRole('button', { name: 'Reintentar eventos' }));
    expect(await block.findByText('Eventos registrados')).toBeInTheDocument();
  });
});
