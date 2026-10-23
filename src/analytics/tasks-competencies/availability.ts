import type { TcAvailability, TcMetricId } from './types';

/**
 * Registro único de disponibilidad de TC1–TC6 (FR-017, FR-028, FR-029).
 * `enabled: true` exige `reviewRef` con la evidencia que cerró el gate
 * (ver contracts/analytics-api.md "Condiciones de habilitación por métrica").
 * Habilitar una métrica es un cambio deliberado en este archivo, nunca una
 * variable de entorno ni una detección por forma de respuesta.
 */
export const tcAvailability: Readonly<Record<TcMetricId, TcAvailability>> = {
  TC1: {
    enabled: false,
    gates: ['P3'],
    pendingKind: 'calc',
    message: 'No disponible por ahora: el cálculo del promedio está en revisión',
  },
  TC2: {
    enabled: false,
    gates: ['P3'],
    pendingKind: 'calc',
    message: 'No disponible por ahora: el cálculo del promedio está en revisión',
  },
  TC3: {
    enabled: true,
    reviewRef: 'specs/003-analiticas-tareas-competencias/contracts/analytics-api.md#TC3',
  },
  TC4: {
    enabled: false,
    gates: ['P4', 'E4'],
    pendingKind: 'model',
    message: 'No disponible por ahora: las competencias todavía no se incluyen en las estadísticas',
  },
  TC5: {
    enabled: false,
    gates: ['P3', 'P4', 'E2', 'E4'],
    pendingKind: 'individual',
    message: 'No disponible por ahora: la app todavía no registra el progreso de los desafíos por usuario',
  },
  TC6: {
    enabled: false,
    gates: ['P3', 'P4', 'E3', 'E4'],
    pendingKind: 'individual',
    message: 'No disponible por ahora: la app todavía no registra el progreso de los desafíos por usuario',
  },
};
