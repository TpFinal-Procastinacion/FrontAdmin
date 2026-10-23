import type { DemoBlockView } from '../../../analytics/demographics/types';
import { DemoBlock } from './DemoBlock';

/** DD3 — usuarios por país: bloqueada por P10, sin selector ni consulta (US3 parcial). */
export function Dd3CountryBlock({ view, retry }: { view: DemoBlockView; retry: () => void }) {
  return <DemoBlock title="Usuarios por país" view={view} retry={retry} />;
}
