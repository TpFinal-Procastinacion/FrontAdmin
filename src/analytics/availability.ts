import type { MetricId } from './types';

interface Availability {
  enabled: boolean;
  reason?: 'P2' | 'P7';
  // Completar únicamente tras evidencia externa y decisión deliberada.
  enablingReview: { backendRevision: string; contractRevision: string; evidence: string; decision: string } | null;
}
export const availability: Readonly<Record<MetricId, Availability>> = {
  M1: { enabled: true, enablingReview: null },
  M2: { enabled: true, enablingReview: null },
  M3: { enabled: false, reason: 'P2', enablingReview: null },
  M4: { enabled: true, enablingReview: null },
  M5: { enabled: false, reason: 'P7', enablingReview: null },
};
