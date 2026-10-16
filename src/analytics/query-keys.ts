import type { QuerySelection, SessionScope } from './types';

export const scopeKey = (scope: SessionScope): string => JSON.stringify([scope.generation, scope.adminId, scope.timezone]);
/** Solo recibe selecciones previamente validadas, nunca borradores del formulario. */
export function queryKey(selection: QuerySelection): string {
  switch (selection.metricId) {
    case 'M1': case 'M4': return selection.metricId;
    case 'M2': return selection.filter.period === 'total' ? 'M2:total' : `M2:${selection.filter.period}:${selection.filter.periodKey}`;
    case 'M3': return `M3:age:${selection.filter.minAge}:${selection.filter.maxAge}`;
    case 'M5': return `M5:${selection.filter.period}`;
  }
}
