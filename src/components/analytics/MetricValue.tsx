import { formatCount, formatMinutes } from '../../analytics/formatters';
export function MetricValue({ value, unit = 'usuarios', average = false }: { value: number; unit?: string; average?: boolean }) {
  return <p role="status" aria-live="polite" aria-atomic="true"><strong style={{ fontSize: '2rem' }}>{average ? formatMinutes(value) : formatCount(value)}</strong> {unit}</p>;
}
