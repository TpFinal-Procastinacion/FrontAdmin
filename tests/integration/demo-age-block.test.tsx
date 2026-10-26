import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { server } from '../msw/server';
import { ANALYTICS } from '../msw/analytics-handlers';
import { demoCalls } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';
import { http, HttpResponse } from 'msw';

function section() {
  return within(screen.getByRole('region', { name: 'Demografía y dispositivos' }));
}
function open() { seedSession(); return renderApp(); }

describe('DD1 — edad promedio (US1, MVP)', () => {
  it.each([{ avg_age: -3 }, { avg_age: 150 }, { avg_age: true }, { avg_age: {} }, { avg_age: [] }, {}])('distingue respuesta inválida %j de null y de cero', async (body) => {
    server.use(http.get(`${ANALYTICS}/age/average`, () => HttpResponse.json(body)));
    open();
    const age = within(await screen.findByRole('region', { name: 'Edad promedio' }));
    await age.findByText('No se pudo interpretar la respuesta');
    expect(age.queryByText('0,0 años')).not.toBeInTheDocument();
    expect(age.queryByText('Sin datos para calcular la edad promedio')).not.toBeInTheDocument();
    expect(age.queryByText(/^Última consulta:/)).not.toBeInTheDocument();
  });
  it('cero es un valor legítimo con su hora, sin filtro ni histograma', async () => {
    server.use(http.get(`${ANALYTICS}/age/average`, () => HttpResponse.json({ avg_age: 0 })));
    open();
    const age = within(await screen.findByRole('region', { name: 'Edad promedio' }));
    await age.findByText('0,0 años');
    expect(age.getByText(/^Última consulta:/)).toBeInTheDocument();
    expect(age.queryByRole('combobox')).not.toBeInTheDocument();
    expect(age.queryByRole('table')).not.toBeInTheDocument();
  });
  it('muestra "24,0 años" y la leyenda de usuarios con edad informada', async () => {
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    await waitFor(() => expect(demoCalls['age/average']).toBeTruthy());
    expect(section().getByText(/24,0 años/)).toBeInTheDocument();
    expect(section().getByText('Usuarios sincronizados que informaron su edad')).toBeInTheDocument();
  });

  it('texto numérico da el mismo resultado que el número', async () => {
    server.use(http.get(`${ANALYTICS}/age/average`, () => HttpResponse.json({ avg_age: '24.0000000000000000' })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(await section().findByText(/24,0 años/)).toBeInTheDocument();
  });

  it('null muestra "Sin datos para calcular la edad promedio" y no 0', async () => {
    server.use(http.get(`${ANALYTICS}/age/average`, () => HttpResponse.json({ avg_age: null })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(await section().findByText('Sin datos para calcular la edad promedio')).toBeInTheDocument();
    expect(section().queryByText('0 años')).not.toBeInTheDocument();
  });

  it('un valor inválido ofrece Reintentar y no muestra 0 ni "Sin datos"', async () => {
    server.use(http.get(`${ANALYTICS}/age/average`, () => HttpResponse.json({ avg_age: 'abc' })));
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(await section().findByText('No se pudo interpretar la respuesta')).toBeInTheDocument();
    expect(section().getByRole('button', { name: 'Reintentar' })).toBeInTheDocument();
    expect(section().queryByText('Sin datos para calcular la edad promedio')).not.toBeInTheDocument();
  });
});

describe('DD4 — no disponible (US5 parcial)', () => {
  it('no emiten ninguna solicitud y muestran el mensaje esperado', async () => {
    open();
    await screen.findByRole('region', { name: 'Demografía y dispositivos' });
    expect(section().getByText('No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas')).toBeInTheDocument();
    await waitFor(() => expect(demoCalls['age/average']).toBeTruthy());
    await waitFor(() => expect(demoCalls['country']).toBeTruthy());
    expect(demoCalls['devices']).toBeUndefined();
  });
});
