import { describe, expect, it } from 'vitest';
import { adaptCountryFiltered, adaptCountryGlobal } from '../../src/analytics/demographics/adapters/country';

describe('adaptadores país', () => {
  it('ordena cantidad descendente y empates por nombre; No informado siempre al final', () => {
    const result = adaptCountryGlobal({ labels: ['Chile', 'sin dato', 'Argentina', 'Brasil'], values: [1, 6, 1, 2], percentages: [10, 60, 10, 20] });
    if (result.metric !== 'DD3' || result.view !== 'global') throw new Error('Resultado inesperado');
    expect(result.rows.map(({ raw }) => raw)).toEqual(['Brasil', 'Argentina', 'Chile', 'sin dato']);
  });
  it('global ordena sin agrupar ni normalizar y excluye opciones sin país', () => {
    const result = adaptCountryGlobal({ labels: ['sin dato', 'Perú', 'Peru', '', 'Argentina', 'argentina'], values: [1, 1, 1, 1, 1, 1], percentages: [16.67, 16.67, 16.67, 16.67, 16.67, 16.67] });
    expect(result).toMatchObject({ metric: 'DD3', view: 'global' });
    if (result.metric !== 'DD3' || result.view !== 'global') throw new Error('Resultado inesperado');
    expect(result.rows.at(-1)?.label).toBe('No informado');
    expect(result.rows.find((row) => row.raw === '')?.label).toBe('Sin nombre');
    expect(new Set(result.options.map(({ raw }) => raw))).toEqual(new Set(['Perú', 'Peru', 'Argentina', 'argentina']));
  });
  it('filtrado conserva porcentaje global y distingue vacío', () => {
    expect(adaptCountryFiltered({ labels: ['Chile'], values: [2], percentages: [20] }, { r: 'country-filtered', country: 'Chile' })).toMatchObject({ found: true, count: 2, percentage: 20 });
    expect(adaptCountryFiltered({ labels: [], values: [], percentages: [] }, { r: 'country-filtered', country: 'Chile' })).toMatchObject({ found: false, country: 'Chile' });
  });
  it.each([
    { labels: ['chile'], values: [2], percentages: [20] },
    { labels: ['Chile', 'Chile'], values: [1, 1], percentages: [10, 10] },
    { labels: ['Chile'], values: ['2'], percentages: [20] },
    { labels: ['Chile'], values: [2], percentages: [101] },
    { labels: ['Chile'], values: [2], percentages: [] },
  ])('rechaza filas inválidas, no coincidentes o múltiples: %j', (body) => {
    expect(() => adaptCountryFiltered(body, { r: 'country-filtered', country: 'Chile' })).toThrow();
  });
});
