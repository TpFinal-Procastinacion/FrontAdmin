import { fireEvent, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { analyticsCalls, analyticsHandler } from '../msw/analytics-handlers';
import { server } from '../msw/server';
import { renderApp, seedSession } from './renderApp';

function open() { seedSession(); return renderApp(); }
describe('Tiempo de pantalla y registros habilitados', () => {
  it('muestra los resultados y aplica rangos y períodos', async () => {
    open();
    const age = within(await screen.findByRole('region', { name: 'Tiempo de pantalla por rango de edad' }));
    expect(await age.findByText(/min por usuario por día/)).toHaveTextContent('75');
    await userEvent.setup().click(age.getByRole('button', { name: '16–20 años' }));
    await waitFor(() => expect(analyticsCalls['screen-time/age-range'].at(-1)?.searchParams.get('min_age')).toBe('16'));
    fireEvent.change(age.getByLabelText('Edad mínima'), { target: { value: '25' } });
    expect(age.getByRole('alert')).toHaveTextContent('Ingresá edades enteras');
    const registrations = within(screen.getByRole('region', { name: 'Registros por mes de alta' }));
    expect(await registrations.findByRole('meter', { name: 'noviembre de 2026' })).toHaveAttribute('value', '3');
    await userEvent.setup().selectOptions(registrations.getByLabelText('Período de registros'), 'last_week');
    await waitFor(() => expect(analyticsCalls['registration-period'].at(-1)?.searchParams.get('period')).toBe('last_week'));
    expect(screen.queryByRole('heading', { name: 'Competencias' })).not.toBeInTheDocument();
  });
  it('distingue ausencia de datos de un promedio cero y un período vacío', async () => {
    server.use(analyticsHandler('screen-time/age-range', { age_range: '0-120', avg_minutes: null }),
      analyticsHandler('registration-period', { period: 'all', labels: [], values: [] }));
    open();
    const age = within(await screen.findByRole('region', { name: 'Tiempo de pantalla por rango de edad' }));
    expect(await age.findByText('Sin datos para este rango')).toBeInTheDocument();
    expect(await screen.findByText('No hay registros en este período')).toBeInTheDocument();
    server.use(analyticsHandler('screen-time/age-range', { age_range: '0-120', avg_minutes: 0 }));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    expect(await age.findByText(/min por usuario por día/)).toHaveTextContent('0');
  });
});
