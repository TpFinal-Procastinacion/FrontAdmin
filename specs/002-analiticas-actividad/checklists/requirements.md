# Specification Quality Checklist: Analíticas de Actividad y Uso

**Purpose**: Validar completitud y calidad de la spec antes de `/speckit-clarify` y `/speckit-plan`
**Created**: 2026-10-13
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación (no se fija biblioteca de gráficos, router ni framework de pruebas; se delega a `/plan`)
- [x] Enfocada en valor para el administrador y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Marcadores `[NEEDS CLARIFICATION]`: 3 (FR-027/Q4, FR-035/Q1, FR-040/Q3), dentro del máximo
- [x] Requisitos testeables y sin ambigüedad, salvo los marcados
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 7 historias
- [x] Casos límite identificados (cero usuarios, null, series vacías, top < 5, filtros inválidos, respuestas fuera de orden, error aislado, red, sesión)
- [x] Alcance acotado con exclusiones explícitas (003, 004, 005, 006)
- [x] Dependencias y supuestos identificados (001, P1, P2, P7, P9)

## Contrato y trazabilidad

- [x] Cada métrica documenta endpoint, parámetros, respuesta, unidad, cálculo, población, ausentes y visualización
- [x] Cálculos verificados contra `analytics_repository.py`, `analytics_router.py`, `analytics_dto.py` y `core/timezone.py`
- [x] No se inventaron campos, `period_key`, períodos ni parámetros
- [x] Diferencias frente a APIAdmin registradas (M3 D1/P2, M4, M5, M2)
- [x] Requisito pendiente de contrato (M3) identificado como dependencia propia, sin simular resultados
- [x] Requisitos trasladados desde 001 (última consulta, aviso de 12 h) incorporados
- [x] Cambio de partición respecto de `docs/features.md` documentado

## Feature Readiness

- [x] Dependencia del feature 001 registrada sin redefinir login ni tokens
- [x] Admin y SUPERADMIN cubiertos
- [x] Constitution Principios I, II, V, VI, VII, VIII reflejados
- [x] No hay `plan.md`, `tasks.md` ni código

## Notes

- La spec queda lista para `/speckit-clarify`: Q1 a Q4 requieren decisión (Q3 está pendiente en la constitution).
- M3 queda "No disponible" hasta que P2 se aplique; es una dependencia, no un defecto de la spec.
