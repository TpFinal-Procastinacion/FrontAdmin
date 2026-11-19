import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { server } from '../msw/server';
import { demoCopy } from '../../src/analytics/demographics/copy';
import { demoCalls, demoHandler, simulatedBlockedHandlers } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';

describe('DD4 con marcas explicitas', () => {
  it('carga marcas, porcentajes y tabla sin consultar modelos, y actualiza', async () => {
    server.use(...simulatedBlockedHandlers);
    seedSession(); renderApp();
    const brand = within(await screen.findByRole('region', { name: demoCopy.brandTitle }));
    await brand.findByRole('list', { name: 'Distribución por marca' });
    await userEvent.setup().click(brand.getByText('Ver datos de marcas'));
    const table = within(brand.getByRole('table'));
    expect(table.getByRole('row', { name: 'Samsung 5 50 %' })).toBeInTheDocument();
    expect(table.getByRole('row', { name: 'Sin marca informada 2 20 %' })).toBeInTheDocument();
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(demoCalls['device-brands']).toHaveLength(2));
    expect(demoCalls.devices).toBeUndefined();
    expect(brand.queryByText(/Galaxy|Android/)).not.toBeInTheDocument();
  });
  it('permite reintentar un error y distingue una poblacion vacia', async () => {
    server.use(demoHandler('device-brands', {}, { status: 500 }));
    seedSession(); renderApp();
    const brand = within(await screen.findByRole('region', { name: demoCopy.brandTitle }));
    await brand.findByRole('alert');
    server.use(demoHandler('device-brands', { labels: [], values: [], percentages: [] }));
    await userEvent.setup().click(brand.getByRole('button', { name: 'Reintentar' }));
    expect(await brand.findByText(demoCopy.empty)).toBeInTheDocument();
    expect(brand.queryByRole('list')).not.toBeInTheDocument();
    expect(demoCalls.devices).toBeUndefined();
  });
});
