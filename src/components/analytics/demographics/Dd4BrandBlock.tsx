import type { DemoBlockView } from '../../../analytics/demographics/types';
import { demoCopy } from '../../../analytics/demographics/copy';
import { DemoBlock } from './DemoBlock';

/** DD4 — marca de dispositivo: bloqueada por P5; sin endpoint de consumo definido (US5 parcial). */
export function Dd4BrandBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  return <DemoBlock title={demoCopy.brandTitle} view={view} retry={retry} />;
}
