import type { DemoBlockView } from '../../../analytics/demographics/types';
import { DemoBlock } from './DemoBlock';

/** DD4 — marca de dispositivo: bloqueada por P5; sin endpoint de consumo definido (US5 parcial). */
export function Dd4BrandBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  return <DemoBlock title="Usuarios por marca de dispositivo" view={view} retry={retry} />;
}
