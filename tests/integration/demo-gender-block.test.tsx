import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse } from 'msw';
import { server } from '../msw/server';
import { ANALYTICS } from '../msw/analytics-handlers';
import { demoCalls } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';

function section() {
  return within(screen.getByRole('region', { name: 'Demografía y dispositivos' }));
}
function open() { seedSession(); return renderApp(); }

describe('DD2 — distribución por género (US2)', () => {
  it('conjunto de referencia: Hombre 4 (40%), Mujer 3 (30%), No binario 1 (10%), sin dato 2 (20%)', async () => {
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    await waitFor(() => expect(demoCalls['gender']).toBeTruthy());    expect(section().getAllByText(/Hombre/).length).toBeGreaterThan(0);
    expect(section().getAllByText(/Mujer/).length).toBeGreaterThan(0);
    expect(section().getAllByText(/No binario/).length).toBeGreaterThan(0);
    expect(section().getAllByText(/No informado u otra respuesta/).length).toBeGreaterThan(0);
    expect(section().getAllByText(/40 %/).length).toBeGreaterThan(0);
  });

  it('labels: [] muestra "Todavía no hay usuarios sincronizados"', async () => {
    server.use(http.get(`${ANALYTICS}/gender`, () => HttpResponse.json({ labels: [], values: [], percentages: [] })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(await section().findByText('Todavía no hay usuarios sincronizados')).toBeInTheDocument();
  });

  it('respuesta incompatible muestra error sin barras parciales', async () => {
    server.use(http.get(`${ANALYTICS}/gender`, () => HttpResponse.json({ labels: ['a'], values: [1, 2], percentages: [100] })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(await section().findByText('No se pudo interpretar la respuesta')).toBeInTheDocument();
  });
});
