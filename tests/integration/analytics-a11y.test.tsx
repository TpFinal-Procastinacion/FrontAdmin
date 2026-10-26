import { fireEvent, screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { http, HttpResponse } from 'msw';
import { describe, expect, it } from 'vitest';
import { axe } from 'vitest-axe';
import { ANALYTICS, analyticsCalls, analyticsHandler } from '../msw/analytics-handlers';
import { server } from '../msw/server';
import { renderApp, seedSession } from './renderApp';

async function dashboard() {
  seedSession();
  const app = renderApp();
  await within(await screen.findByRole('region', { name: 'Top 5 de apps' })).findByRole('table');
  await within(screen.getByRole('region', { name: 'Usuarios registrados' })).findByText('5');
  await within(screen.getByRole('region', { name: 'Usuarios activos' })).findByText('1');
  return app;
}

describe('accesibilidad del dashboard (sin certificar layout con jsdom)', () => {
  it('cinco regiones identificadas y tabla visible equivalente sin violaciones de axe', async () => {
    const { container } = await dashboard();
    // 5 regiones de 002 (M1-M5) + 1 región contenedora de "Tareas y competencias" (003) + 6 bloques TC1-TC6
    // + 1 región contenedora de "Demografía y dispositivos" (004) + 4 bloques DD1-DD4.
    expect(screen.getAllByRole('region').filter(region => region.tagName === 'SECTION')).toHaveLength(17);
    expect(screen.getByRole('region', { name: 'Top 5 de apps — min por día de uso — Todo el historial' })).toHaveAttribute('tabindex', '0');
    for (const name of ['Usuarios registrados', 'Usuarios activos', 'Tiempo de pantalla por rango de edad', 'Top 5 de apps', 'Registros por mes de alta']) {
      expect(screen.getByRole('heading', { name, level: 3 })).toBeInTheDocument();
    }
    const table = within(screen.getByRole('region', { name: 'Top 5 de apps' })).getByRole('table');
    expect(within(table).getByRole('columnheader', { name: 'App' })).toHaveAttribute('scope', 'col');
    expect(within(table).getByRole('rowheader', { name: 'Instagram' })).toHaveAttribute('scope', 'row');
    expect(await axe(container)).toHaveNoViolations();
    expect(container.textContent).not.toMatch(/APIAdmin|ETL|Redis|TTL|caché|endpoint/);
  });
  it('valores con unidad se anuncian; el teclado alcanza actualización, selector y calendario', async () => {
    await dashboard();
    const block = within(screen.getByRole('region', { name: 'Usuarios registrados' }));
    expect(block.getByRole('status')).toHaveTextContent('5 usuarios');
    const user = userEvent.setup();
    const refresh = screen.getByRole('button', { name: 'Actualizar' });
    refresh.focus(); await user.keyboard('{Enter}');
    await waitFor(() => expect(analyticsCalls['users/total']).toHaveLength(2));
    expect(refresh).toHaveFocus();
    await user.tab();
    const period = screen.getByLabelText('Período de actividad');
    expect(period).toHaveFocus();
    await user.selectOptions(period, 'day'); await user.tab();
    expect(screen.getByLabelText('Día')).toHaveFocus();
    fireEvent.change(screen.getByLabelText('Día'), { target: { value: '' } });
    expect(screen.getByLabelText('Día')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByLabelText('Día')).toHaveAccessibleDescription('Elegí una fecha para consultar');
  });
  it('errores de bloque y de formulario conservan etiquetas y semántica accesible', async () => {
    server.use(analyticsHandler('users/total', {}, 500));
    seedSession(); const { container } = renderApp();
    await screen.findByText('El servidor tuvo un problema. Intentá de nuevo más tarde');
    await userEvent.setup().selectOptions(screen.getByLabelText('Período de actividad'), 'day');
    fireEvent.change(screen.getByLabelText('Día'), { target: { value: '' } });
    expect(await axe(container)).toHaveNoViolations();
  });
  it('un éxito vacío sigue explícito y con su hora al fallar la conexión', async () => {
    server.use(analyticsHandler('apps/top5', { labels: [], values: [] }));
    seedSession(); const { container } = renderApp();
    const region = await screen.findByRole('region', { name: 'Top 5 de apps' });
    const block = within(region);
    await block.findByText('Todavía no hay datos de uso de apps');
    const timestamp = block.getByText(/^Última consulta:/).textContent;
    server.use(http.get(`${ANALYTICS}/apps/top5`, () => HttpResponse.error()));
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await block.findByText('No se pudo conectar. Los datos pueden estar desactualizados');
    expect(block.getByText('Todavía no hay datos de uso de apps')).toBeInTheDocument();
    expect(block.getByText(/^Última consulta:/).textContent).toBe(timestamp);
    expect(await axe(container)).toHaveNoViolations();
  });
});
