import { formatAverageAge } from '../../../analytics/demographics/formatters';
import type { DemoBlockView } from '../../../analytics/demographics/types';
import { DemoBlock } from './DemoBlock';
import styles from './Dd1AverageAgeBlock.module.css';

/** DD1 — edad promedio: solo indicador, sin histograma, distribución ni filtro (A11). */
export function Dd1AverageAgeBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD1' ? view.result : null;
  return <DemoBlock title="Edad promedio" view={view} retry={retry}>
    <p className={styles.legend}>Usuarios sincronizados que informaron su edad</p>
    {result && (result.avgAge === null
      ? <p role="status">Sin datos para calcular la edad promedio</p>
      : <p className={styles.value}>{formatAverageAge(result.avgAge)} años</p>)}
  </DemoBlock>;
}
