import type { DemoAvailability, DemoBlockId } from './types';
import { demoCopy } from './copy';

/**
 * Registro único de disponibilidad de DD1–DD4 (FR-006 a FR-039, data-model §1).
 * `enabled: true` exige `reviewRef`; DD3 cierra P10 con pruebas reales locales.
 * DD4 conserva P5 pendiente (ver contracts/analytics-api.md "Condiciones de
 * habilitación por métrica"). DD4 no tiene recurso ni adapter registrado:
 * ninguna ruta de código consulta `/devices`.
 */
export const demoAvailability: Readonly<Record<DemoBlockId, DemoAvailability>> = {
  DD1: {
    enabled: true,
    reviewRef: 'specs/004-analiticas-demografia/contracts/analytics-api.md#DD1',
  },
  DD2: {
    enabled: true,
    reviewRef: 'specs/004-analiticas-demografia/contracts/analytics-api.md#DD2',
  },
  DD3: {
    enabled: true,
    reviewRef: 'docs/verificacion-tareas-pais.md#usuarios-por-pais',
  },
  DD4: {
    enabled: false,
    gates: ['P5'],
    pendingKind: 'origin-data',
    message: demoCopy.brandUnavailable,
  },
};
