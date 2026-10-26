import { screen, within, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { http, HttpResponse, delay } from 'msw';
import { demoCopy } from '../../src/analytics/demographics/copy';
import { server } from '../msw/server';
import { ANALYTICS } from '../msw/analytics-handlers';
import { demoCalls } from '../msw/demographics-handlers';
import { renderApp, seedSession } from './renderApp';

async function open() {
  seedSession(); renderApp();
  const country = within(await screen.findByRole('region', { name: demoCopy.countryTitle }));
  await country.findByRole('table');
  return country;
}

describe('DD3 país habilitado', () => {
  it('torta y ranking con porcentajes globales; selector exacto sin No informado; Chile mantiene 20% y volver a todos no filtra', async () => {
    const country = await open();
    expect(within(country.getByRole('table')).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['5', '50 %', '2', '20 %', '3', '30 %']);
    expect(within(country.getByRole('list', { name: 'Top 5 de países' })).getByText('20 %')).toBeInTheDocument();
    const selector = country.getByRole('combobox', { name: 'País' });
    expect(within(selector).getAllByRole('option').map((option) => option.textContent)).toEqual(['Todos los países', 'Argentina', 'Chile']);
    await userEvent.selectOptions(selector, 'Chile');
    const table = await country.findByRole('table', { name: /Chile/ });
    expect(within(table).getAllByRole('cell').map((cell) => cell.textContent)).toEqual(['2', '20 %']);
    expect(demoCalls.country.at(-1)?.searchParams.get('country')).toBe('Chile');
    const count = demoCalls.country.length;
    await userEvent.selectOptions(selector, '');
    await country.findByRole('table', { name: /^Usuarios por país/ });
    expect(demoCalls.country).toHaveLength(count);
  });

  it('sin coincidencias no inventa un cero y conserva el selector', async () => {
    const country = await open();
    server.use(http.get(`${ANALYTICS}/country`, () => HttpResponse.json({ labels: [], values: [], percentages: [] })));
    await userEvent.selectOptions(country.getByRole('combobox'), 'Chile');
    expect(await country.findByText('Sin usuarios en Chile')).toBeInTheDocument();
    expect(country.queryByRole('table')).not.toBeInTheDocument();
    expect(country.getByRole('combobox')).toBeEnabled();
  });

  it('un error filtrado permite reintentar solo el filtro y mantiene opciones globales', async () => {
    const country = await open();
    let selectedCalls = 0;
    server.use(http.get(`${ANALYTICS}/country`, ({ request }) => {
      if (!new URL(request.url).searchParams.has('country')) throw new Error('El reintento local no debe repetir la consulta global');
      selectedCalls++;
      return selectedCalls === 1 ? new HttpResponse(null, { status: 500 }) : HttpResponse.json({ labels: ['Chile'], values: [2], percentages: [20] });
    }));
    await userEvent.selectOptions(country.getByRole('combobox'), 'Chile');
    await country.findByText(demoCopy.server);
    expect(country.getByRole('option', { name: 'Argentina' })).toBeInTheDocument();
    await userEvent.click(country.getByRole('button', { name: 'Reintentar' }));
    await country.findByRole('table', { name: /Chile/ });
    expect(selectedCalls).toBe(2);
  });

  it('cambios rápidos descartan respuestas antiguas y preservan tildes/mayúsculas en el query', async () => {
    const requests: string[] = [];
    server.use(http.get(`${ANALYTICS}/country`, async ({ request }) => {
      const selected = new URL(request.url).searchParams.get('country');
      if (selected === null) return HttpResponse.json({ labels: ['Argentina', 'argentina', 'Perú'], values: [1, 1, 1], percentages: [33.33, 33.33, 33.33] });
      requests.push(selected);
      if (selected === 'Argentina') await delay(150);
      return HttpResponse.json({ labels: [selected], values: [1], percentages: [33.33] });
    }));
    const country = await open();
    await userEvent.selectOptions(country.getByRole('combobox'), 'Argentina');
    await waitFor(() => expect(requests).toContain('Argentina'));
    await userEvent.selectOptions(country.getByRole('combobox'), 'argentina');
    await country.findByRole('table', { name: /^argentina/ });
    await userEvent.selectOptions(country.getByRole('combobox'), 'Perú');
    await country.findByRole('table', { name: /^Perú/ });
    await new Promise((resolve) => setTimeout(resolve, 180));
    expect(country.getByRole('combobox')).toHaveValue('Perú');
    expect(country.getByRole('table')).toHaveAccessibleName(/^Perú/);
    expect(requests).toEqual(['Argentina', 'argentina', 'Perú']);
  });

  it('global vacío no ofrece países ficticios', async () => {
    server.use(http.get(`${ANALYTICS}/country`, () => HttpResponse.json({ labels: [], values: [], percentages: [] })));
    seedSession(); renderApp();
    const country = within(await screen.findByRole('region', { name: demoCopy.countryTitle }));
    await country.findByText(demoCopy.empty);
    expect(country.getAllByRole('option')).toHaveLength(1);
    expect(country.queryByRole('table')).not.toBeInTheDocument();
  });
});
