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
  it('preserva categoría desconocida y no agrega categorías ausentes ni combina filas repetidas', async () => {
    server.use(http.get(`${ANALYTICS}/gender`, () => HttpResponse.json({ labels: ['Otra respuesta', 'Otra respuesta', 'sin dato'], values: [4, 3, 3], percentages: [40, 30, 30] })));
    open();
    const gender = within(await screen.findByRole('region', { name: 'Género' }));
    const table = within(await gender.findByRole('table'));
    expect(table.getAllByRole('rowheader').map((cell) => cell.textContent)).toEqual(['Otra respuesta', 'Otra respuesta', 'No informado u otra respuesta']);
    expect(table.queryByRole('rowheader', { name: 'Hombre' })).not.toBeInTheDocument();
    expect(table.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['4', '40 %', '3', '30 %', '3', '30 %']);
  });
  it.each([[33.33, 33.33, 33.33], [33.34, 33.34, 33.33]])('no fuerza que los porcentajes sumen 100: %j', async (a, b, c) => {
    server.use(http.get(`${ANALYTICS}/gender`, () => HttpResponse.json({ labels: ['Hombre', 'Mujer', 'No binario'], values: [1, 1, 1], percentages: [a, b, c] })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    const table = within(await within(screen.getByRole('region', { name: 'Género' })).findByRole('table'));
    expect(table.getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['1', `${String(a).replace('.', ',')} %`, '1', `${String(b).replace('.', ',')} %`, '1', `${String(c).replace('.', ',')} %`]);
  });
  it('cantidad positiva con porcentaje cero muestra el umbral confirmado; singular con 1', async () => {
    server.use(http.get(`${ANALYTICS}/gender`, () => HttpResponse.json({ labels: ['Hombre', 'Mujer'], values: [1, 100000], percentages: [0, 100] })));
    open();
    const gender = within(await screen.findByRole('region', { name: 'Género' }));
    await gender.findByRole('table');
    const legend = within(gender.getByRole('list', { name: 'Distribución de género' }));
    expect(legend.getByText('1 usuario')).toBeInTheDocument();
    expect(legend.getByText('Menos de 0,01 %')).toBeInTheDocument();
    expect(within(gender.getByRole('table')).getByText('Menos de 0,01 %')).toBeInTheDocument();
  });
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
