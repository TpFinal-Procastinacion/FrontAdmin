import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../msw/server';
import { ANALYTICS } from '../msw/analytics-handlers';
import { renderApp, seedSession } from './renderApp';

function open() { seedSession(); renderApp(); }

describe('promedios TC1/TC2 habilitados', () => {
  it('muestra 0,6 / 0,4 y cambia a no completadas 0,2 sin afectar el promedio total', async () => {
    open();
    const total = within(await screen.findByRole('region', { name: 'Promedio de tareas registradas por usuario' }));
    const completed = within(await screen.findByRole('region', { name: 'Promedio de tareas completadas por usuario' }));
    await total.findByText('0,6');
    await completed.findByText('0,4');
    await userEvent.selectOptions(completed.getByRole('combobox', { name: 'Estado de las tareas' }), 'not-completed');
    const pending = within(await screen.findByRole('region', { name: 'Promedio de tareas no completadas por usuario' }));
    await pending.findByText('0,2');
    expect(total.getByText('0,6')).toBeInTheDocument();
  });
  it.each([null, 0])('distingue base vacía null de promedio cero: %s', async (value) => {
    server.use(http.get(`${ANALYTICS}/tasks/summary`, ({ request }) => HttpResponse.json({
      avg_tasks_per_user: value, avg_completed_tasks_per_user: value,
      status_filter: new URL(request.url).searchParams.get('status'),
    })));
    open();
    const total = within(await screen.findByRole('region', { name: 'Promedio de tareas registradas por usuario' }));
    if (value === null) {
      await total.findByText('Sin datos para calcular el promedio');
      expect(total.queryByText('0')).not.toBeInTheDocument();
    } else {
      await total.findByText('0');
      expect(total.queryByText('Sin datos para calcular el promedio')).not.toBeInTheDocument();
    }
  });
  it('eco incompatible de TC2 falla localmente sin ocultar TC1', async () => {
    server.use(http.get(`${ANALYTICS}/tasks/summary`, () => HttpResponse.json({ avg_tasks_per_user: 0.6, avg_completed_tasks_per_user: 0.4, status_filter: 'all' })));
    open();
    await within(await screen.findByRole('region', { name: 'Promedio de tareas registradas por usuario' })).findByText('0,6');
    const completed = within(screen.getByRole('region', { name: 'Promedio de tareas completadas por usuario' }));
    await completed.findByText('No se pudo interpretar la respuesta');
    expect(completed.getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
  });
});
