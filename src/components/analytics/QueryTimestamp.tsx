import { formatConsultedAt } from '../../analytics/formatters';
import styles from './QueryTimestamp.module.css';

export function QueryTimestamp({ consultedAt }: { consultedAt: number }) {
  return <p className={styles.timestamp}>Última consulta: {formatConsultedAt(consultedAt)}</p>;
}
