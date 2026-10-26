import { formatCount, formatMinutes } from '../../analytics/formatters';
import styles from './MetricValue.module.css';
export function MetricValue({ value, unit = 'usuarios', average = false }: { value: number; unit?: string; average?: boolean }) {
  return <p className={styles.value} role="status" aria-live="polite" aria-atomic="true"><strong>{average ? formatMinutes(value) : formatCount(value)}</strong> {unit}</p>;
}
