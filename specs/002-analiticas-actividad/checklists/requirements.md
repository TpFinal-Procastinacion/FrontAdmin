# Specification Quality Checklist: Analíticas de Actividad y Uso

**Purpose**: Validar completitud y calidad de la spec antes de `/speckit-clarify` y `/speckit-plan`
**Created**: 2026-10-13
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación en los requisitos (biblioteca de gráficos, router y pruebas se eligieron en `/plan`: `research.md` R1, R3 y R9)
- [x] Enfocada en valor para el administrador y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Sin marcadores `[NEEDS CLARIFICATION]`: Q1 a Q5 resueltas el 2026-10-13; Q6 queda como pregunta abierta no bloqueante
- [x] Sin placeholders, requisitos de ejemplo ni comentarios de la plantilla de Spec Kit
- [x] Requisitos testeables y sin ambigüedad
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 7 historias, incluidos estado no disponible y cálculo correcto de M3 (con ejemplo de dos usuarios con distinta cantidad de días)
- [x] Casos límite identificados (cero usuarios, null, series vacías, top < 5, filtros inválidos, respuestas fuera de orden, error aislado, red, sesión, cambio de administrador)
- [x] Alcance acotado con exclusiones explícitas (003, 004; antes 004, 005 y 006) y requisitos pospuestos RP-01 a RP-04
- [x] Dependencias y supuestos identificados (001, P1 pendiente en FastApi, P2, P7, P9, C-M5, Q6)

## Contrato y trazabilidad

- [x] Cada métrica documenta endpoint, parámetros, respuesta, unidad, cálculo, población, ausentes y visualización
- [x] Cálculos verificados contra `analytics_repository.py`, `analytics_router.py`, `analytics_dto.py` y `core/timezone.py`
- [x] No se inventaron campos, `period_key`, períodos ni parámetros
- [x] Diferencias frente a APIAdmin registradas (M3 D1/P2, M4, M5, M2)
- [x] Requisitos pendientes de contrato (M3 por P2, M5 por P7) identificados como dependencias propias, sin simular resultados ni afirmar que APIAdmin ya fue corregido
- [x] Requisitos trasladados desde 001 (última consulta, aviso de 12 h) incorporados
- [x] Cambio de partición respecto de `docs/features.md` documentado

## Feature Readiness

- [x] Dependencia del feature 001 registrada sin redefinir login ni tokens
- [x] Admin y SUPERADMIN cubiertos
- [x] Constitution Principios I, II, V, VI, VII, VIII reflejados (v0.2.1)
- [x] `plan.md` y `tasks.md` generados; sin código implementado

## Notes

- Q6 (qué evento de la app crea el registro de actividad) sigue **abierta y no bloqueante**,
  como indica la spec. Propietario: área A — Android, con coordinación de C y D. Mientras no se
  confirme, M2 usa el texto provisional de FR-015/US2.8. No bloquea el cierre de la spec ni la
  entrega parcial.
- M3 sigue "No disponible" hasta que P2 se aplique y M5 hasta que P7 se aplique; son dependencias, no defectos de la spec.
