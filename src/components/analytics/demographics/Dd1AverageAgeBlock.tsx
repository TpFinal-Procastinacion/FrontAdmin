import { formatAverageAge } from '../../../analytics/demographics/formatters';
import type { DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DemoBlock } from './DemoBlock';
import styles from './Dd1AverageAgeBlock.module.css';

/** DD1 — edad promedio: solo indicador, sin histograma, distribución ni filtro (A11). */
export function Dd1AverageAgeBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  const result = view.kind === 'ready' && view.result.metric === 'DD1' ? view.result : null;
  return <DemoBlock title={demoCopy.ageTitle} view={view} retry={retry}>
    <p className={styles.legend}>{demoCopy.agePopulation}</p>
    {result && (result.avgAge === null
      ? <p role="status">{demoCopy.noAge}</p>
      : <p className={styles.value}>{formatAverageAge(result.avgAge)} {demoCopy.ageUnit}</p>)}
  </DemoBlock>;
}
