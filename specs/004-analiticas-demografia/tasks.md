---

description: "Lista de tareas de 004-analiticas-demografia"
---

# Tasks: Analíticas de Demografía y Dispositivos

**Actualización 26/10/2026:** P10 cerrado y DD3 habilitada con pruebas reales de colisión, caché y porcentaje global. UI, selector, adapters y registro implementados; ver [evidencia vigente](../../docs/verificacion-tareas-pais.md). Equivalencias: adapters de país consolidados en `adapters/country.ts`, pruebas en `demo-adapter-country.test.ts`, `demo-country-block.test.tsx` y matriz ejecutable `scripts/demo/analytics_gates.py`. Las casillas históricas no certifican todavía toda la matriz visual de T055 ni un commit de publicación; DD4/P5 siguen pendientes. Este estado prevalece sobre el resumen de entrega parcial siguiente.

**Feature**: 004-analiticas-demografia. **Fecha**: 2026-10-14. **Rama Git observada**: main.
**Estado (2026-10-25, /speckit.implement)**: 57/79 tareas verificadas para el alcance disponible, con equivalencias
arquitectónicas registradas en [quickstart.md](./quickstart.md). DD1/DD2 operativos; DD3/DD4 no disponibles, sin consulta.
T045–T055 y T066–T072 (18 tareas CONDICIONADAS) conservan sus gates P10/P5 abiertos. T031/T041/T065 tienen pruebas
reales creadas pero su ejecución sigue pendiente; T076 requiere revisión manual. No se certifica el alcance condicionado.
**Input**: [spec](./spec.md), [plan](./plan.md), [research](./research.md), [modelo del cliente](./data-model.md), [quickstart](./quickstart.md) y contratos de
[API](./contracts/analytics-api.md), [UI](./contracts/section-ui.md) y [cambios compartidos](./contracts/shared-changes.md). Constitution v0.2.1 (borrador).

**Prerrequisitos**: plan.md, spec.md, research.md, data-model.md, contracts/ y quickstart.md (todos presentes).

**Tests**: se incluyen porque spec (SC-001–SC-011), plan (matriz de verificación) y research R12 exigen comprobación con mocks (MSW) y, aparte, integración real. Escribir primero los casos indicados,
comprobar que fallan por comportamiento ausente y validarlos después de implementar. No añadir frameworks.

**Organización**: por historia de usuario del spec; cada fase es un incremento verificable por separado.

## Formato, alcance y reglas

Formato obligatorio: **- [ ] Tnnn [P?] [USn?] Descripción con rutas exactas**. Las rutas son relativas a `FrontAdmin/`. IDs locales de 004; las tareas de 001, 002 y 003 se citan con prefijo
**001:Tnnn** / **002:Tnnn** / **003:Tnnn** (ver [tasks de 001](../001-acceso-panel/tasks.md), [002](../002-analiticas-actividad/tasks.md) y [003](../003-analiticas-tareas-competencias/tasks.md)).

- **[P]**: archivos distintos y sin dependencia pendiente. Nunca en paralelo: `DemographicsSection.tsx`, `resources.ts`, `availability.ts`, `labels.ts`, `queries.ts`/`reducer.ts`, `adapters.ts` ni los mismos tests/handlers.
- **[USn]**: solo en fases de historia. Setup, fundamento y cierre no llevan etiqueta.
- **Entrega parcial (hoy)**: edad promedio (DD1) y género (DD2) operativos; país (DD3) y marca (DD4) "No disponible por ahora" **sin consultar** `/country` ni `/devices`.
- **CONDICIONADA** = habilitación futura. No ejecutar ni marcar completa hasta cerrar su gate con la evidencia de [analytics-api.md](./contracts/analytics-api.md). No bloquea el cierre parcial.
  Gates: DD3 → **P10** (aplicada y verificada con la matriz de colisión real); DD4 → **P5** (contrato de marca publicado y datos reales). P1 (CORS) condiciona la integración en navegador de todas.
  Qué **no** habilita: valor presente, forma válida, validación de etiqueta o coherencia, prueba con mocks, variable de entorno, versión de API o cambios locales sin ejecución ni revisión.
- No hay tareas para corregir caché, ETL, CORS ni el modelo de marca: lo entregan APIAdmin/ETL/App/QA (P10, P11, P1, P5). Esas defensas del cliente **no** se declaran como solución.
- Propuestas sin aprobar (DP-1 a DP-7 de la spec) se implementan aisladas y se marcan en cada tarea para poder cambiarlas sin rediseñar.
- 001, 002 y 003 tienen implementación: lo que 004 consume se **verifica** (auditoría 2026-10-25), no se asume. No se modifica la spec ni `docs/contrato-apiadmin.md`. Sin dependencias de runtime nuevas.
- Fixtures simuladas identificadas como tales; nunca fallback de runtime ni sustituto de la API real.

## Phase 1: Setup y preparación compartida

**Propósito**: comprobar la base de 001/002/003 y preparar el trabajo propio de 004 sin duplicar sesión, cliente ni coordinador.

- [x] T001 Auditar la entrega de 001, 002 y 003 en package.json, lockfile, src/api/client.ts, src/session/SessionProvider.tsx, src/analytics/{types,reducer,queries,availability,adapters,formatters,filters,query-keys}.ts, src/analytics/AnalyticsProvider.tsx, src/analytics/tasks-competencies/{availability,resources}.ts, src/pages/DashboardPage.tsx y src/components/analytics/{MetricBlock,MetricValue,BlockState,DataTable,HorizontalBarChart}.tsx; registrar disponibilidad y desvíos en specs/004-analiticas-demografia/quickstart.md (prerrequisitos). Referenciar 001:T001–T017, 002:T005–T018, T054, T055 y 003:T005–T021, T049–T051 sin confundir tareas escritas con implementación terminada.
- [x] T002 Tras entregar 001/002, **verificar** que `requestProtected(path, { query?, signal, expectedGeneration }): Promise<unknown>` en src/api/client.ts admite `query: Record<string, string | number>` y **codifica** el valor sin alterarlo (espacios, tildes, `&`, `=`, `%`, "São Tomé"); y que el snapshot trae `generation`, `adminId`, `timezone`, `rol` y `sessionAbortSignal`. 004 solo los consume; si falta algo, registrar el desvío y resolverlo en 001, no en archivos de 004. Plan: "Cambios compartidos".
- [x] T003 Crear tests/msw/demographics-handlers.ts y registrarlo en tests/setup.ts sin pisar los handlers de 001/002/003: `GET /api/admin/analytics/age/average`, `/gender`, `/country` (con y sin `country`) y `/devices`, con fixtures **explícitamente simuladas** del conjunto de referencia (edad 24,0 y su texto `"24.0000000000000000"`; género 4/3/1/2; país Argentina 5, Chile 2, sin dato 3; `/devices` con modelos y `percentages: null`), delay, errores 401/403/422 (`detail` texto y lista)/5xx y contador de solicitudes por endpoint y por valor de `country`.
- [x] T004 Registrar en specs/004-analiticas-demografia/quickstart.md y contracts/analytics-api.md el estado y responsable de P1, P5, P10, P11, E5, E6 y P9, y de DP-1 a DP-7, separando evidencia simulada / real / manual y revisión de backend / contrato. Sin decidir negocio ni tocar APIAdmin, ETL ni Firestore.

**Checkpoint**: base y tooling identificados. El fundamento puede probarse con mocks aunque P1, P5 y P10 sigan abiertos; T002 solo es gate de integración real.

## Phase 2: Fundamento de la sección (cambios SD-1 a SD-8 y piezas comunes)

**Propósito**: tipos, disponibilidad, recursos con slots, validación, formato, filtro de selección abierta, barras/tabla y contenedor antes de cualquier bloque.
Los cambios en archivos de 002/003 son los registrados en [shared-changes.md](./contracts/shared-changes.md); no se hace ningún otro.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta completar esta fase.

- [x] T005 Ampliar src/analytics/types.ts (SD-1) según data-model.md §§1–5: `DemoBlockId = "DD1" | "DD2" | "DD3" | "DD4"`, `DemoGateId = "P5" | "P10"`, unión de disponibilidad con `pendingKind` `origin-data` / `backend-cache`, `DemoResourceId` (`age-average`, `gender`, `country-global`, `country-filtered` con `country: string`), `DistRow { sourceIndex; raw; label; count; percentage }`, `CountryOption`, resultados DD1/DD2/DD3 (`found: false | true`) y `DemoBlockView` (unavailable/loading/ready+`stale?`/empty/error con `client`/invalidResponse). Invariante: "`enabled: true` sin `reviewRef` no compila". Promises/AbortControllers fuera del reducer.
- [x] T006 [P] Escribir tests/unit/demo-availability.test.ts: estado inicial (DD1 y DD2 enabled con `reviewRef`; DD3 disabled con gate P10 y `backend-cache`; DD4 disabled con gate P5 y `origin-data`); `// @ts-expect-error` para `enabled: true` sin `reviewRef`; un bloque disabled no tiene estado de carga ni de resultado, no es suscriptor y no emite solicitudes; DD4 no tiene recurso ni adapter registrado; mensajes exactos de bloqueo. Depende de T005.
- [x] T007 Implementar el registro de disponibilidad: ampliar src/analytics/availability.ts (003 S3) con los gates P5/P10, los nuevos `pendingKind` y una entrada que gobierne **dos recursos** (SD-2), y crear src/analytics/demographics/availability.ts con DD1–DD4 como única fuente, cerrada por defecto, con los mensajes "No disponible por ahora: la distribución por país está en revisión" y "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas". Sin variable de entorno, flag remoto ni detección por forma de respuesta. Pasar T006; depende de T005/003:T007.
- [x] T008 [P] Crear src/analytics/demographics/copy.ts con todos los textos de la sección (títulos, leyendas "Usuarios sincronizados" y "Usuarios sincronizados que informaron su edad", "Sin datos para calcular la edad promedio", "Todavía no hay usuarios sincronizados", "Sin usuarios en [país]", nota "No se puede filtrar por país no informado", mensajes de bloqueo, "No informado", "No informado u otra respuesta", "Sin nombre"), sin nombres de campo, endpoint, ETL, caché ni códigos. Depende de T005.
- [x] T009 [P] Escribir tests/unit/demo-resources.test.ts: key canónica `age-average` / `gender` / `country` / `` `country?country=${encodeURIComponent(country)}` `` (casos "São Tomé", "a b", "a&b=c", "100%"), `ScopedKey` distinto al cambiar generation/adminId/timezone, slots con `activeKey` y `requestId`, y que los bloques disabled no cuenten como suscriptores. Depende de T005.
- [x] T010 Crear src/analytics/demographics/resources.ts: `DemoResourceId`, key canónica, `ScopedKey`, registro recurso → bloque suscriptor habilitado y slots; DD3 → `country-global` y `country-filtered` bajo una sola disponibilidad; **sin entrada para DD4**. Registro de endpoints y adapters se completa por historia. Pasar T009; depende de T005/T007/003:T009.
- [x] T011 [P] Escribir tests/unit/demo-adapters-common.test.ts para los validadores (data-model §3): **Conteo** "entero seguro `>= 0`; sin strings" (`4.0` válido; `4.5`, `-1`, `NaN`, `"2"`, booleano, ausente inválidos); **Porcentaje** número finito en [0, 100], sin coerción de texto (`"20"` y `101` inválidos); **Promedio con rango** `[0, 120]` con `allowNumericString` (`"24.0000000000000000"` válido; `-3`, `150`, `"abc"`, `NaN` inválidos; `null` válido). Entrada siempre `unknown`. Prepara T012; depende de T005.
- [x] T012 Ampliar src/analytics/adapters.ts (SD-3) con `readCount`, `readPercentage(value)` y `readAverage(value, { allowNumericString, range })` sin alterar el comportamiento de las métricas de 002/003 (opciones por campo, no cambio global); sin casts que oculten inválidos. Pasar T011; depende de 002:T018/003:T011.
- [x] T013 [P] Escribir tests/unit/demo-percent.test.ts (spec FR-037, research R7): `formatPercent` hasta 2 decimales sin ceros finales en `es-AR` ("80 %", "33,33 %"); `formatPercentWithCount(count, pct, rule)`: cantidad 0 → "0 %"; cantidad 1 y pct 0 con `twoDecimals` → "Menos de 0,01 %"; con `roundingCause` → "0 % por redondeo"; con `unconfirmed` → "0 %"; el umbral nunca se inventa. Registro por endpoint: género `twoDecimals`, país `unconfirmed`. Prepara T014; depende de T005.
- [x] T014 Ampliar src/analytics/formatters.ts (SD-7) con `formatPercent` y `formatPercentWithCount`, y crear src/analytics/demographics/percent.ts con las reglas `twoDecimals` / `roundingCause` / `unconfirmed` y su registro por endpoint (género `twoDecimals` por contrato A13; país `unconfirmed` hasta cerrar E6). Cambiar una regla es un cambio de código con la revisión de contrato como `reviewRef`. Pasar T013; depende de 002:T013/003:T013.
- [x] T015 Escribir tests/integration/demo-slots.test.tsx con cliente controlado y registro de disponibilidad inyectable (habilita DD3 **solo dentro del test**): una solicitud vigente por `resourceKey`; `ensureLoaded` idempotente con StrictMode; cambiar el país aborta la solicitud del slot, incrementa `requestId` y descarta respuestas de otra key **sin alimentar la memoria**; volver a una key con éxito la muestra sin reconsultar; 20 cambios desordenados gana el último (SC-006); errores tardíos y `finally` que no elimina un `requestId` posterior; cambio de scope vacía todo; bloques disabled nunca consultan. Prepara T016; depende de T010.
- [x] T016 Ampliar src/analytics/reducer.ts y queries.ts (SD-6): slots por filtro con `activeKey`/`requestId`, aborto al cambiar la selección, guards scope/key/requestId también en errores, respuestas obsoletas fuera de la memoria, `stale` solo para red/5xx de la **misma key** con éxito previo (conserva `consultedAt`), `invalidResponse` y 4xx sin datos; consultar exige bloque habilitado **y** adapter registrado. Sin polling, TTL cliente ni retry automático. Pasar T015; depende de T010/003:T015.
- [x] T017 [P] Escribir tests/unit/demo-filters.test.ts (SD-5, spec FR-015, FR-018): filtro `country: string | null` (`null` = "Todos los países", sin consulta filtrada); selección abierta sin borrador ni botón; `countryOptions(rows)` excluye `sin dato` y etiquetas vacías o de espacios, respeta el orden de `sortCountries` y no ofrece texto libre; la selección vigente se conserva aunque no figure en la distribución; el valor se envía tal cual, sin normalizar. Depende de T005.
- [x] T018 Ampliar src/analytics/filters.ts y query-keys.ts (SD-5): filtro de selección abierta derivado de una respuesta, aplicado al elegir, perdido al recargar/logout/cambio de administrador; key `country?country=<encodeURIComponent>`. Pasar T017; depende de T010/003:T017.
- [x] T019 Ampliar src/analytics/AnalyticsProvider.tsx (SD-8): estado único para todas las secciones; la limpieza de sesión (logout, expiración, 401 vigente, cambio de `adminId`/`timezone`/generación) vacía resultados, aborta consultas y vacía `filters.country`; sin `localStorage`/`sessionStorage`/IndexedDB para analíticas. Depende de T016/T018/003:T018.
- [x] T020 [P] Escribir tests/unit/demo-chart-table.test.tsx (SD-4): `HorizontalBarChart` con largo por **cantidad** desde cero, valor y texto secundario (porcentaje) visibles, máximo cero sin división; `DataTable` con `caption`, `th scope`, columna de porcentaje, filas con etiqueta repetida distinguidas por posición y mismo orden que las barras. Prepara T021; depende de T005.
- [x] T021 Ampliar src/components/analytics/HorizontalBarChart.tsx y DataTable.tsx (SD-4) con texto secundario opcional por fila y clave de fila por posición; sin cambiar su uso en 002. Pasar T020; depende de 002:T054/T055.
- [x] T022 Crear src/components/analytics/demographics/DemographicsSection.tsx y su CSS Module: `h2` exactamente "Demografía y dispositivos", aviso "Los datos se sincronizan desde la app cada 12 horas" y leyenda de alcance "Usuarios sincronizados" (sin afirmar que sean todos los registrados, P11); cuatro regiones DD1–DD4 en ese orden resueltas por el registro de T007, con los textos de T008. Sin fetch ni autenticación propios. Depende de T007/T008/002:T015.
- [x] T023 Registrar la sección en el registro de secciones de src/pages/DashboardPage.tsx (003 S4): se monta sin modificar "Actividad y uso" ni "Tareas y competencias", y el único "Actualizar" itera los bloques habilitados de todas las secciones y nunca los disabled. Sin render ni solicitudes antes de `authenticated`; sin ruta nueva (FR-001). Depende de T019/T022/003:T021.

**Checkpoint**: fundamento verificable con mocks. Sección visible con cuatro regiones sin contenido; ningún bloque consulta sin adapter. No crear sesión, rutas ni cliente HTTP.

## Phase 3: US1 — Ver la edad promedio (P1) 🎯 MVP

**Objetivo**: DD1 operativo con indicador en años, adaptación de tipos y `null`/inválido diferenciados.
**Prueba independiente**: número, texto numérico, `null`, valores fuera de 0–120 y respuestas mal formadas, con API apagada y 5xx.

- [x] T024 [P] [US1] Escribir tests/unit/demo-adapter-age.test.ts (FR-006–FR-008, SC-001): `24.0`; `"24.0000000000000000"`; `null` → sin datos; `-3`, `150`, `"abc"`, `NaN`, `true`, objeto, arreglo y clave ausente → inválido; ninguna entrada inválida produce 0 ni "sin datos". Marcar el rango 0–120 como **propuesta DP-1**. Prepara T026.
- [x] T025 [US1] Preparar tests/integration/demo-age-block.test.tsx para US1.1–6 con MSW (T003): "24,0 años", leyenda "Usuarios sincronizados que informaron su edad" y "Última consulta"; mismo resultado con texto numérico; `null` → "Sin datos para calcular la edad promedio" y no 0; inválidos → "No se pudo interpretar la respuesta" con "Reintentar" y no 0 ni "Sin datos"; sin histograma, distribución ni filtro de edad; el panel no estima cuántos usuarios tienen edad. Escribir antes de T028.
- [x] T026 [P] [US1] Crear src/analytics/demographics/adapters/age-average.ts: entrada `unknown`; usa `readAverage(..., { allowNumericString: true, range: [0, 120] })` y emite `{ metric: "DD1", avgAge: number | null }` o `invalidResponse`. Sin recalcular ni combinar con otra respuesta. Pasar T024; depende de T012.
- [x] T027 [US1] Registrar `GET /api/admin/analytics/age/average` (sin parámetros) en src/analytics/demographics/resources.ts y queries.ts con el adapter de T026, recurso `age-average` sin suscriptores compartidos. Depende de T016/T026.
- [x] T028 [P] [US1] Crear src/components/analytics/demographics/Dd1AverageAgeBlock.tsx y su CSS Module con `MetricValue`: título "Edad promedio", unidad "años", valor con un decimal en `es-AR`, leyenda de alcance, `null` como "Sin datos…" con hora de consulta y estados comunes vía BlockState. Pasar los casos de T025; depende de T008/T014/002:T016.
- [x] T029 [US1] Montar DD1 en src/components/analytics/demographics/DemographicsSection.tsx con `ensureLoaded` al montar. Depende de T022/T028.
- [x] T030 [US1] Ejecutar los casos de T025 contra el bloque integrado y comprobar con los contadores de MSW que solo se pide `/age/average` (sin `/country` ni `/devices`). SC-001. Validar T029.
- [ ] T031 [US1] Crear tests/integration-real/demographics-age.real.test.ts (marcado, omitido sin entorno): contra APIAdmin real, primera llamada (número) y segunda desde caché (texto) con el mismo valor; base sin edades → `null`; CORS real desde `http://localhost:5173` (P1). Registrar resultado y fecha en quickstart.md §B. Requiere T002, P1 y entorno; no sustituye a T030 ni bloquea los mocks.

**Checkpoint**: US1 es el MVP verificable con mocks; la evidencia real queda en T031.

## Phase 4: US2 — Ver la distribución por género (P1)

**Objetivo**: DD2 operativo con barras, cantidad, porcentaje, denominador visible y rótulos respetuosos.
**Prueba independiente**: referencia 4/3/1/2, categoría desconocida, categoría ausente, `labels: []` y respuestas incompatibles.

- [x] T032 [P] [US2] Escribir tests/unit/demo-adapter-distribution.test.ts (FR-024–FR-027, SC-005): válidos (`4.0` → 4; `labels: []` vacío válido; etiquetas repetidas separadas por `sourceIndex`); inválidos (`labels` no textos; longitudes distintas; conteo `-1`, `1.5`, `"2"`; porcentaje `101`, `"20"`, ausente; `percentages: null` con filas); coherencia `|pct − count ÷ Σcount × 100| ≤ 0,01` como **defensa adicional (DP-4)**; no se exige Σ% = 100 (99,99 y 100,01 válidos). Un incumplimiento invalida todo el bloque. Prepara T035.
- [x] T033 [P] [US2] Escribir tests/unit/demo-labels-gender.test.ts (FR-010, FR-012): `Hombre`/`Mujer`/`No binario` iguales; `sin dato` → "No informado u otra respuesta"; otra etiqueta tal como llega y antes de "No informado…"; orden fijo; categoría que no llega sin fila en cero; sin términos del listado original. Orden determinista marcado como **propuesta DP-5**. Prepara T036.
- [x] T034 [US2] Preparar tests/integration/demo-gender-block.test.tsx para US2.1–8 con MSW: referencia con "Hombre 4 (40 %)", "Mujer 3 (30 %)", "No binario 1 (10 %)", "No informado u otra respuesta 2 (20 %)"; leyenda de denominador (todos los usuarios sincronizados, incluidos quienes no informaron); etiqueta desconocida; categoría ausente; porcentajes 99,99/100,01 válidos; `labels: []` → "Todavía no hay usuarios sincronizados"; respuestas incompatibles → error sin barras parciales; cantidad 1 con `0` → "Menos de 0,01 %" (regla `twoDecimals`); barras y tabla con los mismos valores. Escribir antes de T038.
- [x] T035 [P] [US2] Crear src/analytics/demographics/adapters/distribution.ts: validador común `readDistribution` sobre `unknown` (`labels`, `values`, `percentages`) con `readCount`/`readPercentage`, coherencia ±0,01 como defensa y emisión de `DistRow[]` con `sourceIndex`, `raw` y `count`; vacío válido. Sin sumar, recalcular ni agrupar. Pasar T032; depende de T012.
- [x] T036 [P] [US2] Crear src/analytics/demographics/labels.ts con la parte de género: `labelFor` y `sortGender` como funciones puras (sin recalcular valores). Pasar T033; depende de T005/T008.
- [x] T037 [US2] Registrar `GET /api/admin/analytics/gender` (sin parámetros) en resources.ts y queries.ts con el adapter de T035 y el orden de T036; recurso `gender`. Depende de T016/T035/T036.
- [x] T038 [P] [US2] Crear src/components/analytics/demographics/Dd2GenderBlock.tsx y su CSS Module: título "Género", unidad "usuarios" y "% del total de usuarios", barras (`HorizontalBarChart`, valor y porcentaje visibles) + `DataTable` con `caption` y columna de porcentaje, leyenda de denominador, porcentajes con `formatPercentWithCount` y la regla de género, estados vacío/error/stale/inválido por BlockState; sin categorías agregadas ni asignadas. Pasar los casos de T034; depende de T014/T021/002:T014.
- [x] T039 [US2] Montar DD2 en DemographicsSection.tsx con `ensureLoaded` al montar. Depende de T029/T038.
- [x] T040 [US2] Ejecutar los casos de T034 contra el bloque integrado y comprobar SC-002, SC-005 y SC-009 (cada cifra visible coincide con un campo de una respuesta). Validar T039.
- [ ] T041 [US2] Crear tests/integration-real/demographics-gender.real.test.ts (marcado, omitido sin entorno): con el conjunto de referencia cargado (Hombre 4, Mujer 3, No binario 1, sin dato 2) cantidades, 40/30/10/20 % y denominador; base vacía → `labels: []`. Registrar resultado en quickstart.md §B. Requiere P1 y entorno.

**Checkpoint**: DD1 y DD2 operativos con mocks. Evidencia real en T031 y T041.

## Phase 5: US3 — Usuarios por país y consulta de un país (P1, bloqueada por P10)

**Objetivo actual**: DD3 "No disponible por ahora", sin consulta, sin selector ni valores. Propuesta DP-7: se bloquea **toda** `/country` (global y filtrada).
**Prueba independiente actual**: cero solicitudes a `/country` al montar, filtrar, reintentar y actualizar; edad y género siguen funcionando.
**Prueba futura**: referencia (Argentina 5, Chile 2, sin dato 3), país sin usuarios, respuestas filtradas inválidas, cambios rápidos y **matriz de colisión real**.

### Entrega parcial: ejecutar sin P10

- [x] T042 [US3] Escribir tests/integration/demo-unavailable-country.test.tsx para US3.1–4 y SC-004: DD3 muestra "No disponible por ahora: la distribución por país está en revisión"; **cero** solicitudes a `/country` al montar, con "Actualizar" y con intento de "Reintentar"; sin selector, valores, "0", "Sin datos", "Reintentar" ni "Última consulta"; edad y género funcionan; aunque P10 esté aplicada en la API, sin `reviewRef` y evidencia sigue no disponible; sin reconstruir la distribución desde otras respuestas. Escribir antes de T043–T044.
- [x] T043 [P] [US3] Crear src/components/analytics/demographics/Dd3CountryBlock.tsx y su CSS Module con título "Usuarios por país" y el estado `unavailable` desde el registro (T007). Sin modo habilitado todavía. Depende de T008.
- [x] T044 [US3] Integrar DD3 no disponible en DemographicsSection.tsx; pasar T042 y verificar SC-004 para `/country`. Depende de T039/T043.

### Ampliación futura: gate G-P10 (DD3 completa)

G-P10 exige P10 aplicada y verificada contra la API real, contrato §13 actualizado con revisión fechada y la matriz de colisión superada. **Saltar T045–T055 en el recorrido parcial**; continuar con US4.

- [ ] T045 [US3] CONDICIONADA G-P10: crear tests/integration-real/demographics-country.real.test.ts (marcado, omitido sin entorno) con la **matriz de colisión** de contracts/analytics-api.md — (1) "Argentina" y "argentina" como valores distintos; (2) "Global" y "global"; (3) `?country=` vacío; (4) global tras cada filtrada y viceversa dentro del TTL; (5) dos clientes intercalados — con caché fría y caliente, y verificar Chile = 20 % del total global y país sin usuarios. Registrar `backendRevision`, `contractRevision`, evidencia, responsable y fecha en contracts/analytics-api.md y quickstart.md §C. Esta tarea verifica y cierra el gate; con cualquier respuesta cruzada, DD3 permanece disabled y T046–T055 bloqueadas. Ninguna prueba con mocks la sustituye ni la da por resuelta.
- [ ] T046 [P] [US3] CONDICIONADA G-P10: escribir tests/unit/demo-labels-country.test.ts: orden por cantidad desc, nombre asc (`es-AR`) y "No informado" al final; `sin dato` → "No informado"; etiqueta vacía o de espacios → "Sin nombre"; "Argentina" y "argentina" filas separadas; `countryOptions` sin `sin dato` ni vacías. Marcar **DP-5/DP-6**. Prepara T049.
- [ ] T047 [P] [US3] CONDICIONADA G-P10: escribir tests/unit/demo-adapter-country-filtered.test.ts (FR-016, FR-017): como máximo una fila; etiqueta exactamente igual al país pedido; `percentages` presente y en [0, 100]; `labels: []` → `found: false` (válido, no error); más de una fila, etiqueta ajena, `percentages` ausente o fuera de rango → inválido. Documentar en el test que es una **defensa adicional y no resuelve P10** (una lista vacía o una fila ajena pueden coincidir con una respuesta legítima). Prepara T050.
- [ ] T048 [US3] CONDICIONADA G-P10: preparar tests/integration/demo-country.test.tsx con MSW **explícitamente simulado** y registro inyectable (no certifica P10) para US3.5–17: distribución con "No informado" al final, incluido en gráfico y denominador y **fuera del selector** con la nota visible; Chile → `[2]`/`[20]` → "Chile: 2 usuarios — 20 % del total de usuarios de la app" sin recalcular; `?country=Peru` → `labels: []` → "Sin usuarios en Peru" y "0 usuarios — 0 %" (**DP-3**) sin error; respuesta filtrada inválida → error en la tarjeta; el filtro no reconsulta edad, género ni la distribución global; 20 cambios desordenados; falla aislada de la tarjeta; "Sin nombre"; regla `unconfirmed` (cantidad 1 con `0` → "0 %"). SC-003, SC-006.
- [ ] T049 [US3] CONDICIONADA G-P10: completar src/analytics/demographics/labels.ts con `labelFor` y `sortCountries` de país y `countryOptions` (selector derivado de la distribución global; **DP-2**). Pasar T046; depende de T036/T046.
- [ ] T050 [P] [US3] CONDICIONADA G-P10: crear src/analytics/demographics/adapters/country-filtered.ts (proyección `found: true | false`, sin combinar con la respuesta global) y la proyección global de país con `readDistribution` y `options`. Pasar T047; depende de T035.
- [ ] T051 [US3] CONDICIONADA G-P10: registrar `GET /api/admin/analytics/country` con `query { country }` en resources.ts y queries.ts como `country-global` (sin parámetros) y `country-filtered` (una solicitud por slot; `country` enviado tal cual por `requestProtected`). Mantener availability en false. Depende de T045/T049/T050/T018.
- [ ] T052 [P] [US3] CONDICIONADA G-P10: crear src/components/analytics/demographics/CountrySelect.tsx y su CSS Module: control nativo con etiqueta visible "País", opciones "Todos los países" + países derivados (sin "No informado" ni texto libre), nota "No se puede filtrar por país no informado", operable por teclado, aplicado al elegir. Depende de T018/T049.
- [ ] T053 [US3] CONDICIONADA G-P10: completar Dd3CountryBlock.tsx en modo habilitado: barras + tabla de la distribución global con `formatPercentWithCount` (regla de país), selector, tarjeta "[país]: N usuarios — P % del total de usuarios de la app" con estados propios y "Reintentar" separados de la distribución, "Última consulta" por recurso. Depende de T021/T051/T052.
- [ ] T054 [US3] CONDICIONADA G-P10: habilitar DD3 deliberadamente en src/analytics/demographics/availability.ts con `reviewRef` a la evidencia de T045 y los casos de T048 verificados, en un único commit; registrar decisión y fecha en contracts/analytics-api.md. No habilitar DD4 ni adivinar por payload; ajustar el alcance del bloqueo si el usuario resuelve **DP-7**. Depende de T045/T053.
- [ ] T055 [US3] CONDICIONADA G-P10: ejecutar tests/integration/demo-country.test.tsx, la matriz de T045 y quickstart.md §C (DD3) y repetir 320/768/1280 px y teclado; registrar resultado. SC-003, SC-006, SC-009.

**Checkpoint (parcial)**: DD3 no disponible y sin tráfico a `/country`; edad y género intactos.

## Phase 6: US4 — Estados, errores, reintento, actualización y convivencia (P1)

**Objetivo**: cada bloque carga, falla y se reintenta por separado; la sección convive con las demás y respeta la sesión.
**Prueba independiente**: fallas por bloque (red, 5xx, 401, 403, 422) y logout con todas las secciones visibles.

- [x] T056 [US4] Preparar tests/integration/demo-states.test.tsx para US4.1–5 (MSW; bloques bloqueados habilitados solo con registro inyectable): falla de un bloque (5xx) no afecta al resto de las tres secciones y "Reintentar" repite solo ese bloque (en país, distribución y tarjeta por separado); "Actualizar" reconsulta solo bloques habilitados y nunca DD3/DD4 bloqueadas ni dispara ETL; falla de red/5xx con éxito previo de la misma key → resultado visible con "Los datos pueden estar desactualizados", hora original y "Reintentar" (+ "No se pudo conectar." si fue red); inválida o 4xx → solo error; sin éxito previo → solo error; "Última consulta: DD/MM/AAAA HH:MM" por bloque y aviso de 12 h; la hora no se presenta como la del ETL. SC-007. Escribir antes de T059–T060.
- [x] T057 [P] [US4] Escribir tests/integration/demo-session.test.tsx (MSW + contrato de 001): 401 vigente cierra según 001 una sola vez y uno de generación vieja no cierra una sesión nueva; 403 → "No tenés permiso para esta acción" sin cerrar sesión; 422 con `detail` texto y lista normalizados a español; logout/expiración/cambio de administrador con consulta en vuelo → respuesta descartada, ningún resultado ni país seleccionado visible ni restaurado; recarga sin analíticas recuperadas; ninguna escritura de estas analíticas en `localStorage`, `sessionStorage` ni IndexedDB. SC-008. Prepara T059.
- [x] T058 [P] [US4] Escribir tests/unit/demo-copy.test.ts (FR-039, SC-011): búsqueda automatizada en todos los textos de la sección de APIAdmin, ETL, endpoint, Redis, Firestore, caché, TTL, `avg_age`, `labels`, `values`, `percentages`, SQL y códigos; que no hay acciones de crear, editar, eliminar ni exportar ni listados o identificadores de usuarios (FR-003); que la población se describe como "usuarios sincronizados" y no como "todos los registrados". Depende de T008.
- [x] T059 [US4] Completar el estado de bloque en DemographicsSection.tsx y BlockState.tsx: "Reintentar" local por bloque y por recurso, aviso `stale` con hora original, "Última consulta" propia, `role="status"`/`role="alert"` solo en el bloque afectado, mapeo de `ApiError.kind` con los mensajes de 003:T049 (`network`, `server`, `forbidden`, `client`, `invalidResponse`) sin detalle interno y sin cifras de otra selección. Reutilizar `QueryTimestamp` y `DataFreshnessNotice` (002:T033, T034). Pasar los casos de T057; depende de T039/T044/003:T049.
- [x] T060 [US4] Completar "Reintentar" y "Actualizar" para los recursos de demografía en AnalyticsProvider.tsx y queries.ts: "Reintentar" repite solo el recurso de su bloque; "Actualizar" inicia en paralelo los bloques habilitados con adapter registrado, comparte `inFlight`, omite los disabled y publica cada respuesta sin barrera global. Sin ETL, polling ni retry automático. Depende de T016/T023/003:T051.
- [x] T061 [US4] Ejecutar los casos de T056, T057 y T058; registrar resultado en quickstart.md §A (puntos 7–10). SC-007, SC-008, SC-011.

**Checkpoint**: entrega parcial funcional: DD1 y DD2 operativos, DD3 y DD4 no disponibles, estados y sesión verificados.

## Phase 7: US5 — Marca de dispositivo (P2, bloqueada por P5)

**Objetivo actual**: DD4 "No disponible por ahora"; no se consume `/devices`, no se infiere marca ni se muestra modelo o plataforma.
**Prueba independiente actual**: cero solicitudes a `/devices`; `/devices` con modelos no se agrupa ni se rotula como marca.
**Prueba futura**: contrato de marca publicado y datos reales cargados desde el origen.

### Entrega parcial: ejecutar sin P5

- [x] T062 [US5] Escribir tests/integration/demo-unavailable-brand.test.tsx para US5.1–3 y SC-004: DD4 muestra "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas", sin valores, "0", "Sin datos", "Reintentar" ni "Última consulta"; **cero** solicitudes a `/devices` o a un endpoint de marca al montar, con "Actualizar" y con "Reintentar"; con `/devices` simulado devolviendo "Samsung Galaxy S25" y "Android" el panel no agrupa, no rotula como marca ni muestra un bloque de modelo o plataforma (RP-03); edad y género funcionan. Escribir antes de T063–T064.
- [x] T063 [P] [US5] Crear src/components/analytics/demographics/Dd4BrandBlock.tsx y su CSS Module con título "Usuarios por marca de dispositivo" y el estado `unavailable` desde el registro; sin modo habilitado, sin recurso y sin reglas, listas, prefijos ni coincidencias de texto para inferir marcas (FR-021). Depende de T008.
- [x] T064 [US5] Integrar DD4 no disponible en DemographicsSection.tsx; pasar T062 y verificar SC-004 para `/devices`. Depende de T044/T063.
- [ ] T065 [P] [US5] Crear tests/integration-real/demographics-devices-contract.real.test.ts (marcado, omitido sin entorno): guardia de contrato que comprueba que `/devices` real devuelve `{ labels, values, percentages: null }` **sin campo de marca**. Es un guardia informativo: no habilita DD4 ni se muestra en el panel. Registrar resultado en quickstart.md §B.

### Ampliación futura: gate G-P5 (DD4)

G-P5 exige el contrato mínimo de marca (campo explícito en origen, ETL, modelo y API; endpoint y respuesta documentados; conteo de usuarios y regla para varios dispositivos; marca ausente) y evidencia real. **Saltar T066–T072 en el recorrido parcial**; continuar con US6. Las tareas se concretan con el endpoint y la respuesta que el contrato publique.

- [ ] T066 [US5] CONDICIONADA G-P5: recibir y verificar la evidencia externa y registrarla en contracts/analytics-api.md y quickstart.md §C: contrato publicado, `backendRevision`, `contractRevision`, responsable y fecha; marca por usuario (no por dispositivo), regla para varios dispositivos y tratamiento de la marca ausente ("No informado"). Sin evidencia válida mantener T067–T072 bloqueadas; no corregir API ni ETL ni derivar marca desde el modelo.
- [ ] T067 [P] [US5] CONDICIONADA G-P5: escribir tests/unit/demo-adapter-brand.test.ts según el contrato publicado: conteos enteros seguros ≥ 0, `labels`/`values` de igual longitud, marca ausente como "No informado", vacío válido, porcentajes solo si el contrato los entrega (RP-02), sin marca inventada. Prepara T068.
- [ ] T068 [US5] CONDICIONADA G-P5: crear src/analytics/demographics/adapters/brand.ts reutilizando `readDistribution` con las reglas de T067. Pasar T067; depende de T035/T066.
- [ ] T069 [US5] CONDICIONADA G-P5: registrar el recurso y el endpoint de marca publicados en resources.ts y queries.ts. Mantener availability en false. Depende de T066/T068.
- [ ] T070 [US5] CONDICIONADA G-P5: completar Dd4BrandBlock.tsx en modo habilitado: barras con cantidad visible + tabla accesible, "No informado" para marca ausente, porcentaje solo si el contrato lo entrega, estados comunes. Preparar y pasar en tests/integration/demo-brand.test.tsx (MSW simulado y registro inyectable) US5.4–5: `["Samsung","Motorola","sin dato"]`/`[3,2,1]`; un contrato que solo devuelve modelos mantiene DD4 no disponible. Depende de T021/T069.
- [ ] T071 [US5] CONDICIONADA G-P5: habilitar DD4 deliberadamente en availability.ts con `reviewRef` de T066, en un único commit. No habilitar DD3 ni adivinar por payload.
- [ ] T072 [US5] CONDICIONADA G-P5: ejecutar quickstart.md §C (DD4) contra APIAdmin real con datos cargados desde el origen y registrar resultado y fecha. SC-004 (modo habilitado).

## Phase 8: US6 — Uso en celular y con teclado (P2)

**Objetivo**: la sección se lee y opera a 320, 768 y 1280 px y solo con teclado, sin depender del color.
**Prueba independiente**: recorrido manual + pruebas automáticas de accesibilidad.

- [x] T073 [US6] Escribir tests/a11y/demographics-section.a11y.test.tsx con vitest-axe sobre la sección con DD1 y DD2 habilitadas y DD3/DD4 no disponibles (y con registro inyectable de todos habilitados): sin violaciones; `table` con `caption` (métrica, unidad, denominador), `th scope` y columna de porcentaje; barras fuera del árbol accesible; `role="status"`/`role="alert"` sin re-anunciar bloques no afectados; selector con etiqueta asociada; orden de tabulación = orden visual. Escribir antes de T074–T075.
- [x] T074 [US6] Ajustar DemographicsSection.module.css y los CSS Modules de los bloques y de CountrySelect con los tokens de 001 (crema, azul oscuro, celeste): `min-width: 0`, apilado desde 320 px, tabla de países con contenedor propio desplazable con `tabindex="0"` y nombre accesible solo si desborda, foco visible; sin desplazamiento horizontal de página. FR-038, SC-010.
- [x] T075 [US6] Completar teclado, semántica y no-dependencia del color en DemographicsSection.tsx, Dd2GenderBlock.tsx, Dd3CountryBlock.tsx y CountrySelect.tsx: significado por texto además de color, valor y porcentaje visibles junto a cada barra, selector operable sin mouse. Pasar T073.
- [ ] T076 [US6] Ejecutar quickstart.md §D: teclado completo, foco visible, lector de pantalla en las tablas, 320 / 768 / 1280 px sin desplazamiento horizontal de página, textos sin nombres internos; registrar resultado y fecha. US6.1–4, SC-010.

## Phase 9: Polish y cierre

**Propósito**: integridad transversal, trazabilidad y documentación.

- [x] T077 [P] Escribir y ejecutar tests/unit/demo-integrity.test.ts (SC-009, FR-021, FR-025): inspección estática de que `/devices` y `/country` solo aparecen en handlers, adapters registrados y pruebas `integration-real`; ningún módulo infiere marca desde modelo o plataforma ni muestra modelo; ninguna suma, división o combinación entre respuestas distintas ni cambio de denominador; ningún acceso a `localStorage`/`sessionStorage`/IndexedDB desde src/analytics/demographics/; ninguna lectura de `import.meta.env` para habilitar bloques; la validación de etiqueta y coherencia está nombrada como defensa y no como solución de P10.
- [x] T078 Actualizar specs/004-analiticas-demografia/contracts/shared-changes.md marcando SD-1 a SD-8 como aplicados (con referencia a T005–T023) y el estado de P5, P10, P11, E5, E6, P1 y P9 (sin darlos por resueltos sin evidencia); actualizar quickstart.md con fecha y resultado de cada escenario A/B/C/D ejecutado y el estado de DP-1 a DP-7 según las decisiones del usuario. Sin tocar la spec ni docs/contrato-apiadmin.md.
- [x] T079 Ejecutar typecheck, lint y la suite completa de Vitest (unit, integración con MSW, a11y) con los comandos de 001/002/003; confirmar que 002 y 003 no se rompieron (sus bloques, filtros, estados y consultas intactos, FR-001) y que las pruebas `integration-real` y las CONDICIONADAS no corren sin entorno ni evidencia. Comprobar la matriz de trazabilidad de plan.md (FR-001–FR-039, SC-001–SC-011).

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias.
- **Fundamento (Phase 2)**: depende de Setup y **bloquea todas las historias**.
- **US1 (Phase 3)**: tras el fundamento; es el MVP.
- **US2 (Phase 4)**: tras T029 (necesita la sección con DD1 montado); independiente del resto de US1.
- **US3 parcial (Phase 5)**: tras T039; **US4 (Phase 6)**: tras US1 y US2 (necesita bloques reales); T060 además necesita T023.
- **US5 parcial (Phase 7)**: tras T044.
- **US6 (Phase 8)**: tras US1 y US2 como mínimo; mejor tras US3/US5 parciales para recorrer los cuatro bloques.
- **Polish (Phase 9)**: tras las fases deseadas.
- **CONDICIONADAS** (T045–T055, T066–T072): solo con su gate cerrado; nunca bloquean el cierre parcial.

### Grafo resumido

```text
Setup T001–T004
   └─> Fundamento T005–T023
          └─> US1 T024–T031 (MVP: edad)
                 └─> US2 T032–T041 (género)
                        ├─> US3 parcial T042–T044 ─┐
                        ├─> US4 T056–T061 ─────────┤
                        └─> US5 parcial T062–T065 ─┴─> US6 T073–T076 ─> Polish T077–T079
   Condicionadas: G-P10 T045–T055 · G-P5 T066–T072
```

### Dependencias internas clave

| Flujo | Orden |
|---|---|
| Disponibilidad | T005 → T006 → T007 |
| Recursos y slots | T009 → T010 → T015 → T016 → T019 / T060 |
| Validación y formato | T011 → T012 · T013 → T014 |
| Filtro de país | T017 → T018 → T052 |
| Edad | T024/T025 → T026 → T027 → T028 → T029 → T030 |
| Género | T032/T033/T034 → T035/T036 → T037 → T038 → T039 → T040 |
| País (parcial) | T042 → T043 → T044 |
| País (condicionada) | T045 → T049/T050 → T051 → T052 → T053 → T054 |
| Marca (parcial) | T062 → T063 → T064 |
| Marca (condicionada) | T066 → T068 → T069 → T070 → T071 |

### Archivos compartidos (no editar en paralelo)

`DemographicsSection.tsx` (T022, T029, T039, T044, T059, T064, T075), `resources.ts` (T010, T027, T037, T051, T069), `availability.ts` de demografía (T007, T054, T071),
`labels.ts` (T036, T049), `queries.ts`/`reducer.ts` (T016, T027, T037, T051, T060, T069), `adapters.ts` (T012), `AnalyticsProvider.tsx` (T019, T060), `BlockState.tsx` (T059),
`tests/msw/demographics-handlers.ts` (T003 y sus ampliaciones).

## Ejemplos de ejecución en paralelo

- **Fundamento** (tras T005): T006, T008, T009, T011, T013, T017 y T020 (tests y copy en archivos distintos); luego T012/T014/T018/T021 según sus pruebas.
- **US1**: T024 y T025 (tests); T026 y T028 en paralelo tras ellos.
- **US2**: T032, T033 y T034 (tests); T035, T036 y T038 en paralelo.
- **US4**: T057 y T058 en paralelo mientras se prepara T056.
- **Entre historias**: con un equipo, US3 parcial, US4 y US5 parcial pueden avanzar en paralelo tras T039 si no se tocan los archivos compartidos al mismo tiempo.

## Estrategia de implementación

1. **MVP**: Setup → Fundamento → US1 (edad). Detenerse y validar con mocks (T030); la evidencia real (T031) llega cuando P1 esté verificado.
2. **Entrega parcial**: añadir US2 (género), US3 y US5 parciales (no disponibles sin consulta) y US4 (estados y sesión); luego US6 y Polish. Esto cumple SC-004 y deja la sección completa con dos bloques habilitados.
3. **Ampliación por gates**: habilitar un bloque por vez, cada uno con su evidencia y su commit (T054, T071). Un gate cerrado no arrastra al otro. El cierre de P10 exige la **matriz de colisión real** (T045); ninguna prueba con mocks ni validación del cliente lo da por resuelto.
4. Mocks y APIAdmin real quedan separados: las pruebas con MSW nunca sustituyen la evidencia de un gate.

## Notas

- [P] = archivos distintos y sin dependencias pendientes. Cada tarea debe poder completarse sin contexto adicional con lo que cita.
- Confirmar que los tests fallen antes de implementar. Un commit por tarea o grupo lógico.
- Evitar: tareas vagas, conflictos en el mismo archivo, habilitar bloques sin evidencia, presentar defensas del cliente como solución de problemas del backend.
