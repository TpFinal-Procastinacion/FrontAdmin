import { describe, expect, it } from 'vitest';
import { adaptTasksByStatus } from '../../src/analytics/tasks-competencies/adapters/tasks-by-status';
import { isApiError } from '../../src/api/errors';

describe('adaptTasksByStatus (TC3)', () => {
  it('ordena completed, pending, resto alfabético, null al final', () => {
    const data = {
      status_filter: 'all',
      items: [
        { status: 'in_progress', count: 3 },
        { status: null, count: 1 },
        { status: 'pending', count: 1 },
        { status: 'completed', count: 2 },
      ],
    };
    const result = adaptTasksByStatus(data, 'all');
    expect(result.rows.map((r) => r.raw)).toEqual(['completed', 'pending', 'in_progress', null]);
    expect(result.rows.map((r) => r.label)).toEqual(['Completada', 'Pendiente', 'in_progress', 'No informado']);
  });
  it('items vacío es válido (rows: [])', () => {
    const result = adaptTasksByStatus({ status_filter: 'completed', items: [] }, 'completed');
    expect(result.rows).toEqual([]);
  });
  it('count 4.0 se interpreta como entero', () => {
    const result = adaptTasksByStatus({ status_filter: 'all', items: [{ status: 'completed', count: 4.0 }] }, 'all');
    expect(result.rows[0].count).toBe(4);
  });
  it('rechaza status_filter distinto del solicitado', () => {
    expect(() => adaptTasksByStatus({ status_filter: 'completed', items: [] }, 'all')).toThrowError();
  });
  it('un ítem inválido invalida todo el bloque', () => {
    try {
      adaptTasksByStatus({ status_filter: 'all', items: [{ status: 'completed', count: -1 }] }, 'all');
      throw new Error('se esperaba error');
    } catch (error) {
      expect(isApiError(error)).toBe(true);
    }
  });
  it('rechaza items ausente o no array', () => {
    expect(() => adaptTasksByStatus({ status_filter: 'all' }, 'all')).toThrowError();
    expect(() => adaptTasksByStatus({ status_filter: 'all', items: {} }, 'all')).toThrowError();
  });
});
