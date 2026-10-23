import { describe, expect, it } from 'vitest';
import { formatAverage, pluralize, unitTasksPerUser } from '../../src/analytics/tasks-competencies/formatters';

describe('formatAverage', () => {
  it('formatea hasta 2 decimales en es-AR', () => {
    expect(formatAverage(0.6)).toBe('0,6');
    expect(formatAverage(0.333)).toBe('0,33');
    expect(formatAverage(0)).toBe('0');
  });
  it('"Menos de 0,01" para 0 < v < 0.01', () => {
    expect(formatAverage(0.004)).toBe('Menos de 0,01');
  });
  it('no convierte 0 en "Menos de 0,01"', () => {
    expect(formatAverage(0)).toBe('0');
  });
});

describe('pluralize / concordancia de unidad', () => {
  it('singular solo para el entero 1', () => {
    expect(unitTasksPerUser(1)).toBe('tarea por usuario');
    expect(unitTasksPerUser(0)).toBe('tareas por usuario');
    expect(unitTasksPerUser(0.5)).toBe('tareas por usuario');
    expect(unitTasksPerUser(2)).toBe('tareas por usuario');
  });
  it('pluralize genérico', () => {
    expect(pluralize(1, 'a', 'b')).toBe('a');
    expect(pluralize(2, 'a', 'b')).toBe('b');
  });
});
