const counts = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 0 });
const averages = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 1 });
export const formatCount = (value: number) => counts.format(value);
export const formatMinutes = (value: number) => averages.format(value);
export function formatMonth(key: string): string {
  const [year, month] = key.split('-').map(Number);
  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, 1);
  return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(date);
}
export function formatConsultedAt(timestamp: number): string {
  const parts = new Intl.DateTimeFormat('es-AR', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(timestamp);
  const part = (name: string) => parts.find((item) => item.type === name)?.value ?? '';
  return `${part('day')}/${part('month')}/${part('year')} ${part('hour')}:${part('minute')}`;
}
