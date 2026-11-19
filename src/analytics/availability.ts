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
  M3: { enabled: true, enablingReview: { backendRevision: 'APIAdmin/FastApi: analytics_repository.py y analytics_service.py, revisión 2026-11-19', contractRevision: 'docs/analiticas-habilitadas-2026-11-19.md', evidence: 'APIAdmin/FastApi/service/scripts/check_activity_metrics.py', decision: 'Habilitada por pedido del usuario, 2026-11-19' } },
  M4: { enabled: true, enablingReview: null },
  M5: { enabled: true, enablingReview: { backendRevision: 'APIAdmin/FastApi: analytics_repository.py y analytics_service.py, revisión 2026-11-19', contractRevision: 'docs/analiticas-habilitadas-2026-11-19.md', evidence: 'APIAdmin/FastApi/service/scripts/check_activity_metrics.py', decision: 'Habilitada por pedido del usuario, 2026-11-19' } },
};
