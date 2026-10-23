/** Formato es-AR, hasta 2 decimales y regla "Menos de 0,01" (FR-037 a FR-040, R9). */
const averageFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const countFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });

export function formatCount(value: number): string {
  return countFormatter.format(value);
}

/** `0 < v < 0.01` se muestra como "Menos de 0,01"; el resto con hasta 2 decimales. */
export function formatAverage(value: number): string {
  if (value > 0 && value < 0.01) return 'Menos de 0,01';
  return averageFormatter.format(value);
}

/** Singular solo para el entero 1; plural para 0, negativos (no deberían darse) y decimales. */
export function pluralize(value: number, singular: string, plural: string): string {
  return value === 1 ? singular : plural;
}

export function unitTasksPerUser(value: number): string {
  return pluralize(value, 'tarea por usuario', 'tareas por usuario');
}

export function unitTasks(value: number): string {
  return pluralize(value, 'tarea', 'tareas');
}

export function unitCompetencies(value: number): string {
  return pluralize(value, 'competencia', 'competencias');
}

export function unitCompetenciesPerUser(value: number): string {
  return pluralize(value, 'competencia por usuario', 'competencias por usuario');
}

export function unitCompletedChallengesPerUser(value: number): string {
  return pluralize(value, 'desafío completado por usuario', 'desafíos completados por usuario');
}

export function formatConsultedAt(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(timestamp);
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`;
}
