# Specification Quality Checklist: Analíticas de Tareas y Competencias

**Purpose**: Validar completitud y calidad de la spec antes de `/speckit-clarify` y `/speckit-plan`
**Created**: 2026-10-13
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación en los requisitos (no se eligen bibliotecas, router, estado ni pruebas; los nombres de endpoints y campos aparecen como referencias de contrato, igual que en 002)
- [x] Enfocada en valor para el administrador y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Sin marcadores `[NEEDS CLARIFICATION]`: Q1 resuelta por el usuario; los pendientes E1 a E4 (antes Q2, Q4, Q5 y la identidad de la instancia) son externos, no bloqueantes y con responsable y condición de habilitación
- [x] Sin placeholders, requisitos de ejemplo ni comentarios de la plantilla de Spec Kit
- [x] Requisitos testeables y sin ambigüedad
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 5 historias, incluidos estados no disponibles, ejemplos de cálculo de tareas y de competencias, vacío, `null`, cero, respuesta inválida y filtros
- [x] Casos límite identificados (estado ausente, estados desconocidos, mayúsculas, sin tareas, sin usuarios, `null` hoy vs. `0` tras P3, `0` engañoso de competencias, `status_filter` distinto, texto numérico, endpoint compartido)
- [x] Alcance acotado con exclusiones explícitas (002, 004 con demografía, perfil propio y gestión de administradores —antes 005 y 006—, intervención sobre tareas, filtros no soportados) y requisitos pospuestos RP-01 a RP-03
- [x] Dependencias y supuestos identificados (001, 002 sin asumir implementación, P1, P3, P4, contrato de Firestore, ETL, P9, E1 a E4)
- [x] Dependencias separadas por métrica: TC4 no requiere P3 ni progreso individual; TC5 y TC6 requieren además datos individuales y denominador correcto
- [x] Identidad de la instancia de competencia verificada contra el código y la documentación: `group_id` + `challenge_id` alcanza solo si distingue ejecuciones; no confirmado (E4)

## Contrato y trazabilidad

- [x] Cada métrica documenta endpoint, parámetros, campos de respuesta, numerador, denominador, población, alcance temporal, estados incluidos, unidad, tratamiento de cero/`null`/vacío, visualización y pendientes
- [x] Cálculos verificados contra `analytics_repository.py`, `analytics_router.py`, `analytics_service.py`, `analytics_dto.py`, `openapi-apiadmin.json`, `tablaGeneralAdmin.sql`, `transformers.py` y `etl_firestore_to_postgres.py`
- [x] No se inventaron campos, parámetros, estados ni filtros; los valores `in_progress` y la forma de `by-status` están identificados como proceden (fixture de pruebas, sin `response_model`)
- [x] Verificado si D2 está confirmada (sí, como objetivo del contrato; no aplicada: P3) y si D3 está confirmada y representada (aprobada en §8; no representada en el modelo: P4)
- [x] Diferencias frente a APIAdmin registradas (denominador, filtro ignorado por `avg_tasks_per_user`, campo con doble significado, `by-status` sin orden ni esquema, conteo por participante, ETL que descarta desafíos)
- [x] Métricas bloqueadas tratadas como en 002: "No disponible por ahora", sin consulta ni valor, habilitación deliberada; "Sin datos" reservado a una métrica habilitada con `null` legítimo
- [x] Contrato `docs/contrato-apiadmin.md` alineado (A4, A5, A7, A12, §8, §9.3, P4, §14): una sola definición de A7 y "No disponible por ahora" en §8
- [x] Que dos métricas compartan endpoint no las equipara; no se derivan valores entre respuestas ni se modifica el denominador en el frontend
- [x] Ejemplos de cálculo con resultados correctos y no válidos para tareas (D2) y competencias (D2 + D3)

## Feature Readiness

- [x] Dependencias de 001 y 002 registradas sin redefinir sesión, roles, rutas, contenedor ni contratos de bloque
- [x] Admin y SUPERADMIN cubiertos; sin acciones de creación, edición ni eliminación
- [x] Sección "Tareas y competencias" definida para convivir con "Actividad y uso"
- [x] Constitution Principios I, II, V, VI, VII, VIII reflejados (v0.2.1)
- [x] `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `quickstart.md` y `contracts/` no generados; sin código implementado

## Notes

- **Aclaraciones del usuario (2026-10-13)** registradas en la spec como confirmación del usuario, sin
  atribuir aprobación al equipo completo: DP-1 a DP-8 confirmadas, Q1 resuelta, definiciones funcionales
  de TC4 a TC6 y dependencias por métrica. Siguen pendientes y externos: E1 (vocabulario de estados),
  E2 (regla de participación), E3 (validación de finalizaciones) y E4 (identidad de la instancia).
  La spec aún no pasó por `/speckit-clarify`.
- **Pendiente de validación entre áreas**: D2 y D3 figuran como decisiones cerradas en el contrato, pero
  el propio contrato indica que no implican acuerdo escrito del equipo completo. La spec queda en
  borrador hasta que P3, P4 y el contrato de Firestore se validen con APIAdmin, ETL y App.
- **Verificación de procedimiento**: los scripts de Spec Kit son solo de Bash y no se ejecutaron en
  Windows; el directorio y los archivos se crearon a mano siguiendo el flujo de `speckit-specify`.
  No existe `.specify/extensions.yml`, por lo que no hay hooks que ejecutar.
- TC1, TC2 y TC4–TC6 seguirán "No disponible" hasta que se apliquen P3 y P4; son dependencias, no
  defectos de la spec.
