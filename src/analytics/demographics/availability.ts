import type { DemoAvailability, DemoBlockId } from './types';

/**
 * Registro único de disponibilidad de DD1–DD4 (FR-006 a FR-039, data-model §1).
 * `enabled: true` exige `reviewRef`; DD3/DD4 quedan `disabled` hasta cerrar
 * P10/P5 con evidencia (ver contracts/analytics-api.md "Condiciones de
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
    enabled: false,
    gates: ['P10'],
    pendingKind: 'backend-cache',
    message: 'No disponible por ahora: la distribución por país está en revisión',
  },
  DD4: {
    enabled: false,
    gates: ['P5'],
    pendingKind: 'origin-data',
    message: 'No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas',
  },
};
