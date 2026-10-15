# Implementation Plan: Analíticas de tareas y competencias

**Branch**: `003-analiticas-tareas-competencias` | **Date**: 2026-10-13 | **Spec**: [spec.md](spec.md)
**Input**: especificación de la feature, sus clarificaciones (sesión 2026-10-13), documentación de 001/002, contrato compartido y código de APIAdmin.

**Alcance de este plan**: diseño técnico. No genera `tasks.md` ni código; no modifica APIAdmin, Firestore ni ETL.

## Summary

Sección "Tareas y competencias" dentro del dashboard de 002, con seis bloques independientes (TC1–TC6). Hoy se puede entregar **solo TC3**; TC1, TC2 y TC4–TC6 se
muestran "No disponible por ahora" sin consultar, y se habilitan una a una por constante versionada con evidencia. Se reutiliza la sesión y el cliente de 001 y el
coordinador, bloques y componentes de 002 con cambios mínimos registrados en `contracts/shared-changes.md`. Sin dependencias nuevas.

## Fuentes revisadas

Spec y checklist de 003; `docs/contrato-apiadmin.md` (§9.1, §10, §13); planes, data models y contratos de 001 y 002; constitution v0.2.1 (borrador);
`analytics_router.py`, `analytics_dto.py`, `analytics_service.py`, `analytics_repository.py`, `main.py`, `config.py` y la fixture de tests de APIAdmin/FastApi.
`FrontAdmin/` no tiene código de SPA: lo de 001/002 es diseño.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 18 — heredado de 001; versiones efectivas las fija el `package.json` de 001.
**Primary Dependencies**: las de 001/002 (Vite, React Router). **Ninguna nueva.** Sin librerías de gráficos, estado ni validación (002 R3, R4, R6).
**Storage**: ninguno propio; resultados solo en memoria; `sessionStorage` solo para la credencial (001).
**Testing**: Vitest + RTL + user-event + MSW + vitest-axe (instaladas en 001 por autorización expresa del solicitante); pruebas de integración contra APIAdmin real separadas.
**Target Platform**: navegadores modernos; 320 px a escritorio.
**Project Type**: SPA consumidora de APIAdmin (sin backend propio).
**Performance Goals**: hasta 4 solicitudes iniciales cuando todo esté habilitado (TC1 `all`, TC2, TC3, challenges); hoy 1. Sin polling ni refetch automático; servidor cachea 600 s.
**Constraints**: solo lectura; sin cálculos derivados en el cliente (FR-021); sin persistencia de analíticas; textos sin detalles internos.
**Scale/Scope**: 6 bloques, 3 endpoints, 2 filtros.

## Constitution Check

Referencia: constitution v0.2.1 (borrador, no ratificada).

### Antes del diseño

| Principio | Evaluación |
|---|---|
| I Frontend consumidor | Cumple: consume la API, sin cálculos de negocio |
| II Responsabilidades | Cumple: sin ETL ni cambios backend en este plan |
| III Autenticación | Cumple: reutiliza 001 sin tocar token ni almacenamiento |
| IV Roles | Cumple: Admin y SUPERADMIN por igual |
| V Integridad de analíticas | Condiciona: P3/P4/E2–E4 abiertos → TC1/2/4/5/6 deshabilitados |
| VI Datos sincronizados | Cumple: aviso de 12 h, memoria solo en sesión |
| VII Diseño y accesibilidad | Cumple a nivel de diseño; verificación pendiente |
| VIII Verificación y Spec-Kit | Excepción autorizada por el solicitante en 001; Principio VIII sin cambios |

### Después del diseño

| Principio | Resultado | Evidencia en el diseño |
|---|---|---|
| I | Cumple | adapters validan y no recalculan (R5, data-model §3) |
| II | Cumple | dependencias externas solo registradas (`shared-changes.md`) |
| III | Cumple | `requestProtected` y snapshot de 001 sin cambios |
| IV | Cumple | sin rutas ni roles nuevos |
| V | **Cumple solo para el alcance parcial** | TC3 habilitado; el resto cerrado por defecto con `reviewRef` obligatorio (R2); campo de dos significados aislado (R4); sin combinar respuestas (FR-021) |
| VI | Cumple | política stale y limpieza por sesión (R8) |
| VII | Cumple a nivel de diseño | barras + tabla, 320 px, teclado (R10, `section-ui.md`) |
| VIII | **Excepciones documentadas** | herramientas de prueba bajo excepción autorizada en 001; contrato compartido sin actualizar tras P1/P3; trazabilidad en este plan; `tasks.md` no generado |

Sin violaciones nuevas. Estado global: **cumple para el alcance parcial, con las excepciones listadas**; no se declara cumplimiento del alcance condicionado.

## Decisiones técnicas (resumen; detalle en research.md)

| Id | Decisión | Ref. |
|---|---|---|
| D-1 | Disponibilidad como constante versionada con unión `enabled/reviewRef`; cerrada por defecto | R2 |
| D-2 | Unidad de consulta = recurso; proyección independiente por bloque; fallo HTTP compartido vs campo inválido | R3 |
| D-3 | TC1 con `status=all` propio, independiente de TC2 | R3 |
| D-4 | `avg_completed_tasks_per_user` aislado en el adapter; nombres `avgGroupTasksPerUser`+`group` | R4 |
| D-5 | Normalización de string numérica solo en promedios; conteos enteros estrictos | R5 |
| D-6 | Rótulos y orden de TC3 deterministas (FR-010/011) | R6 |
| D-7 | Filtros de TC2/TC3 independientes, siempre válidos, sin borrador | R7 |
| D-8 | Stale solo para red/5xx y misma key; limpieza total por sesión | R8 |
| D-9 | Formato `es-AR`, 2 decimales, "Menos de 0,01", concordancia de unidad | R9 |
| D-10 | HTML/CSS + `DataTable`; sin dependencias nuevas | R1, R10 |

## Alcance disponible y condicionado

| Bloque | Estado | Condición |
|---|---|---|
| TC3 | **Disponible** (tras 001, 002 y P1 verificado en integración) | — |
| TC1, TC2 | Condicionados | P3 con evidencia |
| TC4 | Condicionado | P4 + E4 |
| TC5 | Condicionado | TC4 + E2 + P3 |
| TC6 | Condicionado | TC4 + E3 + P3 |

Implementar los mensajes y la estructura de TC1/2/4/5/6 **no completa** su alcance: se completan cuando su gate se cierra con la evidencia de `contracts/analytics-api.md`.

## Dependencias externas

| Id | Estado | Bloquea | Evidencia pendiente |
|---|---|---|---|
| P1 CORS | Código local condicional sin verificar; origen no configurado | integración desde navegador | preflight real |
| P3 divisor | Cambio local en repositorio, sin tests ni revisión; contrato/spec sin actualizar | TC1, TC2 (condiciona TC5/6) | ejemplo `0,6/0,4/0,2`, `null`, caché frío/caliente |
| P4 modelo | Sin cambio | TC4–TC6 | modelo, ETL cargado, conteo `2` |
| E2 participación | Sin evidencia | TC5 | `0,5` |
| E3 finalización | Sin evidencia | TC6 | `0,3` |
| E4 identidad | Sin evidencia | TC4 (base de TC5/6) | identidad confirmada |
| P9 / E1 | Abiertos | no bloquean | `response_model` / lista de estados |

## Cambios compartidos necesarios

Ver `contracts/shared-changes.md`: ninguno en 001; S1–S7 en 002; precisión propuesta a FR-034 (PA-3).

## Puntos abiertos (necesitan confirmación, no bloquean el plan)

- **PA-1**: rótulo de un `status` texto vacío o solo espacios (la spec no lo define; FR-010 solo cubre "ausente"). Mientras no se confirme, se muestra tal como llega y su fila conserva un nombre accesible genérico en la tabla.
- **PA-2**: FR-033 dice "números recibidos como texto"; el borde de la spec lo limita a promedios. Se adopta promedios solamente.
- **PA-3**: precisión a FR-034 para recursos compartidos (Reintentar repite el recurso).
- **PA-4** (resuelto el 2026-10-14): la organización de features es de seis (004 demografía y dispositivos, 005 perfil, 006 gestión de administradores), confirmada por el usuario. El plan no depende de la numeración.

## Verificación y trazabilidad

| Requisito | Decisión | Verificación |
|---|---|---|
| FR-001–FR-004, FR-041 (sección, solo lectura, tokens, 320 px) | D-10 | RTL (estructura), a11y (axe), manual 320/768/1280 |
| FR-006–FR-008 (filtros, descarte, eco) | D-7, D-3 | Reducer + MSW: 20 cambios desordenados (SC-009); eco distinto → inválido |
| FR-009–FR-011 (rótulos y orden) | D-6 | unit `sortStatusRows`/`labelFor`; ejemplo `{completed 2, in_progress 1}` |
| FR-012–FR-016 (promedios) | D-4, D-5 | unit adapters TC1/TC2; ejemplo `0,6/0,4/0,2` (cuando P3) |
| FR-017, FR-028, FR-029 (no disponible) | D-1 | unit de disponibilidad + MSW "sin solicitudes" (SC-004); guard de `reviewRef` |
| FR-018–FR-020 (TC3) | D-6, D-2 | unit adapter + MSW + integración real |
| FR-021, FR-022 (integridad) | D-2 | unit: campo inválido ≠ bloque vecino; revisión de que no hay derivaciones |
| FR-024–FR-027, FR-030 | D-1, D-2 | evidencia `0,5`/`0,3`/`2` al habilitar (quickstart C) |
| FR-032, FR-033 (estados, tipos) | D-5 | unit: 0 vs `null` vs inválido; strings; `2.0` |
| FR-034, FR-035 (retry/actualizar/stale) | D-8 | reducer + MSW: 5xx con éxito previo; 4xx sin dato; Actualizar sin ETL |
| FR-036 (401/403) | 001 | MSW: 401 con generación vigente/vieja; 403 en bloque |
| FR-037–FR-040 (presentación, formato) | D-9 | unit formatters; RTL tabla/leyendas |
| FR-042 (textos) | — | búsqueda automatizada de términos internos en mensajes |
| SC-001, SC-002 | D-6 | integración real (quickstart B) |
| SC-003–SC-008 | D-1, D-2, D-5 | MSW |
| SC-013 | D-8 | MSW sesión |
| SC-005, SC-006 | D-1 | solo al habilitar (quickstart C) |

Pruebas con mocks y pruebas contra APIAdmin real están separadas; las primeras no sustituyen la evidencia de gates.

## Project Structure

### Documentación (esta feature)

```text
specs/003-analiticas-tareas-competencias/
├── plan.md · research.md · data-model.md · quickstart.md
└── contracts/ analytics-api.md · section-ui.md · shared-changes.md
```

### Código previsto (nombres a ajustar al árbol final de 002; no se crea nada ahora)

```text
src/analytics/tasks-competencies/
├── availability.ts        # registro TC1–TC6 (o entradas en el de 002, S3)
├── adapters/              # tasks-summary, tasks-by-status, challenges-summary (+ pruebas)
├── status-labels.ts       # rótulos y sortStatusRows
├── formatters.ts          # promedios/unidades (o extensión de 002, S5)
├── resources.ts           # ResourceId, keys, proyecciones por bloque
└── TasksCompetenciesSection.tsx (+ bloques TC1–TC6)
tests/ (unit, msw, integration-real)
```

**Structure Decision**: submódulo bajo `src/analytics/` de 002; reutiliza `src/components/` (`HorizontalBarChart`, `DataTable`, `MetricBlock`).

## Complexity Tracking

| Elemento | Motivo | Alternativa más simple descartada |
|---|---|---|
| Recurso con proyecciones (S2) | evitar tres solicitudes idénticas a `challenges-summary` y diferenciar fallos | coordinador por bloque |
| Solicitud extra de TC1 (`status=all`) | aislar a TC1 de TC2 (A7) | reutilizar la respuesta de TC2 |

Ninguna violación de la constitution que justificar.
