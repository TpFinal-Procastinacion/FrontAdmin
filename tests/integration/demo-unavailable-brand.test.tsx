import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { server } from '../msw/server';
import { demoCopy } from '../../src/analytics/demographics/copy';
import { demoCalls, demoHandler, simulatedBlockedHandlers } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';

describe('DD4 bloqueado por P5', () => {
  it('no consulta ni infiere marcas desde los modelos simulados, al montar, actualizar o reintentar', async () => {
    server.use(...simulatedBlockedHandlers, demoHandler('age/average', {}, { status: 500 }));
    seedSession(); renderApp();
    const brand = within(await screen.findByRole('region', { name: demoCopy.brandTitle }));
    expect(brand.getByText(demoCopy.brandUnavailable)).toBeInTheDocument();
    expect(brand.queryByRole('button')).not.toBeInTheDocument();
    expect(brand.queryByText(/Última consulta|Sin datos|^0$|Consultando/)).not.toBeInTheDocument();
    const age = within(screen.getByRole('region', { name: demoCopy.ageTitle }));
    await age.findByRole('alert');
    await userEvent.setup().click(age.getByRole('button', { name: 'Reintentar' }));
    await waitFor(() => expect(demoCalls['age/average']).toHaveLength(2));
    await age.findByRole('alert');
    await userEvent.setup().click(screen.getByRole('button', { name: 'Actualizar' }));
    await waitFor(() => expect(demoCalls['age/average']).toHaveLength(3));
    await age.findByRole('alert');
    await within(screen.getByRole('region', { name: 'Género' })).findByRole('table');
    expect(demoCalls.devices).toBeUndefined();
    expect(demoCalls.country).toBeTruthy();
    expect(screen.queryByText(/Samsung|Galaxy|Android|Motorola/)).not.toBeInTheDocument();
  });
});
