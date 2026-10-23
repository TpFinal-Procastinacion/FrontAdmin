import { describe, expect, it } from 'vitest';
import { labelFor, sortStatusRows } from '../../src/analytics/tasks-competencies/status-labels';
import type { StatusRow } from '../../src/analytics/tasks-competencies/types';

describe('labelFor', () => {
  it('traduce completed, pending y null; deja el resto tal como llega', () => {
    expect(labelFor('completed')).toBe('Completada');
    expect(labelFor('pending')).toBe('Pendiente');
    expect(labelFor(null)).toBe('No informado');
    expect(labelFor('in_progress')).toBe('in_progress');
    expect(labelFor('Completed')).toBe('Completed');
  });
});

describe('sortStatusRows', () => {
  const row = (raw: string | null, sourceIndex: number): StatusRow => ({ sourceIndex, raw, label: labelFor(raw), count: 1 });
  it('ordena completed, pending, resto alfabético, null al final', () => {
    const rows = [row('zebra', 0), row(null, 1), row('pending', 2), row('alpha', 3), row('completed', 4)];
    expect(sortStatusRows(rows).map((r) => r.raw)).toEqual(['completed', 'pending', 'alpha', 'zebra', null]);
  });
  it('desempata por sourceIndex cuando el nombre es igual', () => {
    const rows = [row('x', 5), row('x', 2)];
    expect(sortStatusRows(rows).map((r) => r.sourceIndex)).toEqual([2, 5]);
  });
  it('no ordena por conteo', () => {
    const rows = [{ ...row('a', 0), count: 100 }, { ...row('b', 1), count: 1 }];
    expect(sortStatusRows(rows).map((r) => r.raw)).toEqual(['a', 'b']);
  });
});
