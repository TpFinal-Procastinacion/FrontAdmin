const countFormatter = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const ageFormatter = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

export function formatCount(value: number): string {
  return countFormatter.format(value);
}

/** Edad promedio con 1 decimal fijo ("24,0 años"). */
export function formatAverageAge(value: number): string {
  return ageFormatter.format(value);
}

export function formatConsultedAt(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(timestamp);
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`;
}
