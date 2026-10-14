# Implementation Plan: Analíticas de Demografía y Dispositivos

**Branch**: `004-analiticas-demografia` | **Date**: 2026-10-14 | **Spec**: [spec.md](spec.md)
**Input**: spec, checklist y decisiones del usuario del 2026-10-14; documentación de 001, 002 y 003; contrato compartido; código de APIAdmin y del ETL.

**Alcance de este plan**: diseño técnico. No genera `tasks.md` ni código; no modifica APIAdmin, ETL ni Firestore. Perfil y contraseña son 005; gestión de administradores, 006.

## Summary

Sección "Demografía y dispositivos" dentro del dashboard de 002, con cuatro bloques independientes (DD1–DD4). Hoy se pueden entregar **edad promedio (DD1) y género (DD2)**.
**País (DD3)** queda "No disponible por ahora" por P10 (la caché de `/country` puede devolver datos cruzados) y **marca de dispositivo (DD4)** por P5 (no existe el dato de marca);
ninguna consulta sale hacia `/country` ni `/devices` mientras estén bloqueadas. Se reutiliza sesión y cliente de 001, coordinador, bloques y formato de 002 y la disponibilidad
por métrica y los recursos de 003, con los cambios mínimos de `contracts/shared-changes.md`. Sin dependencias nuevas. Ninguna defensa del cliente se presenta como solución de un
problema de backend.

## Fuentes revisadas

Spec, checklist y decisiones de 004; `docs/features.md` (seis features) y `docs/contrato-apiadmin.md` (§5, §9, §13–§15, alineados el 2026-10-14); planes, data models y contratos de 001, 002 y 003;
constitution v0.2.1 (borrador); `analytics_router.py`, `analytics_dto.py`, `analytics_service.py`, `analytics_repository.py`, `analytics_cache.py`, `config.py`, `main.py` y
`docs/openapi-apiadmin.json`; `transformers.py`, `etl_firestore_to_postgres.py` y `tablaGeneralAdmin.sql`. Estado de cada dependencia externa en [research.md](research.md) R2.
`FrontAdmin/` no tiene código de SPA: lo de 001/002/003 es diseño. La feature activa (`.specify/feature.json`) es `specs/004-analiticas-demografia`; no existe `.specify/extensions.yml`.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 18 — heredado de 001; versiones efectivas las fija el `package.json` de 001.
**Primary Dependencies**: las de 001/002 (Vite, React Router). **Ninguna nueva.** Sin librerías de gráficos, estado ni validación (002 R3, R4, R6).
**Storage**: ninguno propio; resultados solo en memoria; `sessionStorage` solo para la credencial (001). Ninguna analítica en almacenamiento del navegador.
**Testing**: Vitest + RTL + user-event + MSW + vitest-axe (bajo G-TEST de 001); pruebas de integración contra APIAdmin real separadas y marcadas.
**Target Platform**: navegadores modernos; 320 px a escritorio.
**Project Type**: SPA consumidora de APIAdmin (sin backend propio).
**Performance Goals**: 2 solicitudes iniciales hoy (`age/average`, `gender`); 3 al cargar y 4 con país elegido cuando DD3 esté habilitada; 0 para DD4. Sin polling ni refetch; el servidor cachea 900 s.
**Constraints**: solo lectura; sin recalcular valores ni denominadores; sin combinar respuestas; sin inferir marca; sin persistir analíticas; textos sin detalles internos; población descrita como "usuarios sincronizados".
**Scale/Scope**: 4 bloques, 4 endpoints (1 sin consumo), 1 filtro (país, bloqueado).

## Constitution Check

Referencia: constitution v0.2.1 (borrador, no ratificada).

### Antes del diseño

| Principio | Evaluación |
|---|---|
| I Frontend consumidor | Cumple: consume la API, sin cálculos de negocio ni cambio de denominadores |
| II Responsabilidades | Cumple: P5, P10 y P11 son de APIAdmin/ETL/App y solo se registran |
| III Autenticación | Cumple: reutiliza 001 sin tocar token ni almacenamiento |
| IV Roles | Cumple: Admin y SUPERADMIN por igual |
| V Integridad de analíticas | **Condiciona**: P5 y P10 abiertos → DD4 y DD3 bloqueadas; datos demográficos ausentes como "No informado"; sin categoría inventada |
| VI Datos sincronizados | Cumple: aviso de 12 h, memoria solo en sesión, última consulta ≠ último ETL |
| VII Diseño y accesibilidad | Cumple a nivel de diseño; verificación pendiente |
| VIII Verificación y Spec-Kit | **Condiciona**: G-TEST de 001 sin cerrar; evidencia real pendiente |

### Después del diseño

| Principio | Resultado | Evidencia en el diseño |
|---|---|---|
| I | Cumple | adapters validan y no recalculan; porcentajes tal como llegan; reglas de redondeo por contrato (R4–R7) |
| II | Cumple | dependencias externas solo registradas (`shared-changes.md`); sin cambios en APIAdmin/ETL |
| III | Cumple | `requestProtected` y snapshot de 001 sin cambios; el país viaja en `query` |
| IV | Cumple | sin rutas ni roles nuevos |
| V | **Cumple solo para el alcance parcial** | DD1 y DD2 habilitadas; DD3 (P10) y DD4 (P5) cerradas por defecto con `reviewRef` obligatorio (R9); validaciones de etiqueta y coherencia declaradas defensas adicionales (R5); población = usuarios sincronizados (R10) |
| VI | Cumple | stale solo de la misma key; limpieza por sesión; `consultedAt` ≠ ETL (R8) |
| VII | Cumple a nivel de diseño | barras + tabla, 320 px, teclado, vocabulario compartido (R11, `section-ui.md`) |
| VIII | **Excepciones documentadas** | G-TEST pendiente; contrato de 003/002 sin implementar; matriz de colisión como verificación real pendiente (R12); `tasks.md` no generado |

Sin violaciones nuevas. Estado global: **cumple para el alcance parcial, con las excepciones listadas**; no se declara cumplimiento del alcance condicionado.

## Decisiones técnicas (resumen; detalle en research.md)

| Id | Decisión | Ref. | Estado |
|---|---|---|---|
| D-1 | Submódulo `src/analytics/demographics/`; disponibilidad como constante versionada (DD1/DD2 enabled con `reviewRef`; DD3 gate P10; DD4 gate P5), cerrada por defecto | R9 | Confirmada (bloqueos y mensaje compartido); alcance de DD3 completo: **propuesta DP-7** |
| D-2 | Un recurso por bloque; DD3 con dos recursos y una disponibilidad; DD4 sin recurso ni adapter | R3 | Diseño |
| D-3 | `avg_age`: `null` → sin datos; [0, 120] o texto numérico en rango → valor; resto → error | R4 | Confirmada salvo el rango: **DP-1** |
| D-4 | Distribuciones: validación estricta común; coherencia ±0,01 y etiqueta filtrada como **defensas adicionales**, no como solución de P10 | R5 | Etiqueta: confirmada como defensa; ±0,01: **DP-4** |
| D-5 | Rótulos y orden deterministas (género fijo; países por cantidad, nombre y "No informado" al final); "Sin nombre" | R6 | **DP-5, DP-6** |
| D-6 | Selector de país derivado de la distribución global, sin "No informado" ni texto libre, con nota visible | R6 | "No informado" no seleccionable: confirmada; resto **DP-2** |
| D-7 | Porcentaje redondeado a cero según regla por endpoint (`twoDecimals`/`roundingCause`/`unconfirmed`); género confirmada, país sin confirmar (E6) | R7 | Confirmada |
| D-8 | Slots por filtro, key con `encodeURIComponent`, abortar al cambiar, respuestas obsoletas no alimentan memoria; stale solo red/5xx misma key | R8 | Reutiliza 002/003 |
| D-9 | Población descrita como "usuarios sincronizados"; textos en un módulo único | R10 | Confirmada |
| D-10 | `HorizontalBarChart` (por cantidad) + `DataTable` con porcentaje; sin dependencias nuevas | R11 | Diseño |
| D-11 | Verificación en dos niveles; matriz de colisión de `/country` solo como evidencia real pendiente | R12 | Confirmada |

## Alcance disponible y condicionado

| Bloque | Estado | Condición de habilitación (detalle en `contracts/analytics-api.md`) |
|---|---|---|
| DD1 edad promedio | **Disponible** (tras 001, 002, 003 y P1 verificado en integración) | evidencia real cache miss/hit y `null` |
| DD2 género | **Disponible** (ídem) | evidencia real con el conjunto de referencia |
| DD3 país | **Condicionado (P10)** | P10 aplicada y matriz de colisión verificada; contrato §13 actualizado |
| DD4 marca | **Condicionado (P5)** | contrato de marca publicado y datos cargados desde el origen |

Implementar la estructura y los mensajes de DD3/DD4 **no completa** su alcance: se completa cuando su gate se cierra con evidencia real.

## Dependencias externas

| Id | Estado (por lectura, 2026-10-14) | Bloquea | Evidencia pendiente |
|---|---|---|---|
| P1 CORS | middleware condicional; origen no configurado en `FastApi` | integración en navegador | preflight real |
| P5 marca | sin campo en origen, ETL, tabla ni API | DD4 | contrato de marca + datos reales |
| P10 caché `/country` | sin cambio (`lower()` y `country:global`) | DD3 | corrección + matriz de colisión |
| P11 ETL edad | sin cambio (descarta al usuario completo) | no bloquea; afecta población | corrección + prueba con edad inválida |
| E5 vocabulario de género | sin evidencia | no bloquea | lista cerrada |
| E6 redondeo de A14 | `ROUND(…, 2)` en código, sin contrato | regla "Menos de 0,01 %" de DD3 | contrato A14 actualizado |
| P9 OpenAPI | sin cambio | no bloquea | `response_model` de `/age/average` |

Responsables y cambios requeridos en `contracts/shared-changes.md`. Nada se declara resuelto por pruebas con mocks.

## Cambios compartidos necesarios

Ver `contracts/shared-changes.md`: ninguno en 001; SD-1 a SD-8 en 002/003 (tipos, disponibilidad con dos recursos, utilidades de adaptación y formato, barras/tabla con porcentaje,
filtro de selección abierta, slots y limpieza del país).

## Puntos abiertos (propuestas sin aprobar; no bloquean el plan)

- **DP-1** rango 0–120 para la edad; **DP-2** selector derivado de la distribución global; **DP-3** "0 usuarios — 0 %" para un país sin usuarios; **DP-4** tolerancia ±0,01 y validación de etiqueta como defensas;
  **DP-5** orden determinista; **DP-6** "Sin nombre"; **DP-7** bloqueo de **todo** `/country` (global y filtrada), relajable solo para la global si el usuario acepta la exposición residual.
- Cada una está aislada en un punto del diseño (adapter, función de orden, registro de disponibilidad) para cambiarla sin rediseñar.

## Verificación y trazabilidad

| Requisito de la spec | Decisión | Verificación |
|---|---|---|
| FR-001–FR-005, FR-038 (sección, solo lectura, tokens, 320 px) | D-1, D-10 | RTL (estructura), a11y (axe), manual 320/768/1280 |
| FR-006–FR-008, SC-001 (edad) | D-3 | unit adapter: número, texto, `null`, `-3`, `150`, `NaN`, objeto, ausente |
| FR-009–FR-012, SC-002 (género) | D-4, D-5 | unit adapter y rótulos; ejemplo de referencia; categoría desconocida; ausente sin fila en cero |
| FR-011, FR-013–FR-018, SC-003 (país habilitado) | D-4–D-8 | MSW con registro inyectable (no certifica P10): `[2]/[20]`, `labels: []`, fila ajena |
| FR-019a–FR-019b, SC-004 (DD3 bloqueada) | D-1, D-2 | unit de disponibilidad + MSW "cero solicitudes a `/country`"; guardia de `reviewRef` |
| P10 (colisiones) | D-4 (defensa), D-11 | **matriz de colisión real** (quickstart C): verificación pendiente del backend |
| FR-020–FR-023, SC-004 (marca) | D-1, D-2 | MSW "cero solicitudes a `/devices`"; modelos no agrupados ni mostrados; contrato `/devices` sin marca (real) |
| FR-024–FR-027, SC-005 (validación) | D-4 | unit adapters: longitudes, conteos `-1`/`1.5`/`"2"`, porcentajes `101`/`"20"`/ausente; incoherencia |
| FR-037 (porcentaje redondeado) | D-7 | unit `formatPercentWithCount` por regla y por cantidad |
| FR-028–FR-033, SC-007 (estados, retry, actualizar, stale) | D-8 | reducer + MSW: 5xx con éxito previo; 4xx sin dato; aislamiento entre secciones |
| FR-018, FR-031, SC-006 (filtro y descarte) | D-8 | 20 cambios desordenados; respuestas de otra key no alimentan memoria |
| SC-008 (sesión) | D-8 | MSW: logout/expiración/cambio de admin con consulta en vuelo; sin almacenamiento del navegador |
| FR-034–FR-036, SC-010 (visualización, tabla) | D-10 | RTL tabla/leyendas; axe; manual |
| FR-039, SC-011 (textos) | D-9 | búsqueda automatizada de términos internos |
| SC-009 (sin valores derivados) | D-4, D-7 | revisión estática: ninguna suma/división entre respuestas distintas ni cambio de denominador |

Pruebas con mocks y pruebas contra APIAdmin real están separadas; las primeras no sustituyen la evidencia de gates ni cierran P5, P10 ni P11.

## Project Structure

### Documentación (esta feature)

```text
specs/004-analiticas-demografia/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── checklists/requirements.md
└── contracts/ analytics-api.md · section-ui.md · shared-changes.md
```

### Código previsto (nombres a ajustar al árbol final de 002/003; no se crea nada ahora)

```text
src/analytics/demographics/
├── availability.ts        # DD1–DD4 (o entradas en el registro de 003)
├── adapters/              # age-average, distribution (gender/country) y country-filtered (+ pruebas)
├── labels.ts              # rótulos, orden, "Sin nombre", countryOptions
├── percent.ts             # reglas de redondeo y formatPercentWithCount (o extensión de formatters de 002)
├── resources.ts           # DemoResourceId, keys, slots
├── copy.ts                # textos y mensajes de bloqueo
└── DemographicsSection.tsx (+ bloques DD1–DD4)
tests/ (unit, msw, integration, integration-real, a11y)
```

**Structure Decision**: submódulo bajo `src/analytics/` de 002; reutiliza `src/components/` (`HorizontalBarChart`, `DataTable`, `MetricBlock`, `MetricValue`, `BlockState`).

## Complexity Tracking

| Elemento | Motivo | Alternativa más simple descartada |
|---|---|---|
| Entrada de disponibilidad que gobierna dos recursos (DD3) | ambas consultas comparten el riesgo de P10 | habilitar solo el global (relajación DP-7, no aprobada) |
| Filtro de selección abierta derivado de una respuesta (SD-5) | los países son texto libre del perfil | lista fija de países (inventaría datos) o texto libre (rompe la igualdad exacta) |
| Reglas de redondeo por endpoint | la precisión depende del contrato | umbral fijo "0,01" (inventaría precisión) |

Ninguna violación de la constitution que justificar.
