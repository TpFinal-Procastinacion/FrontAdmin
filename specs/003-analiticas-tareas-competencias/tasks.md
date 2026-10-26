---

description: "Lista de tareas de 003-analiticas-tareas-competencias"
---

# Tasks: Analíticas de Tareas y Competencias

**Actualización 26/10/2026:** ampliación TC1/TC2 implementada y habilitada tras verificar P3 para tareas con HTTP/PostgreSQL/Redis reales. Referencia vigente: [evidencia y mapeo del contrato](../../docs/verificacion-tareas-pais.md). Recursos y adapters se consolidaron como prevé la implementación existente; las notas históricas de bloqueo no describen ya TC1/TC2. TC4–TC6 siguen pendientes. No se creó un commit nuevo ni se certifica el origen Firebase.

**Feature**: 003-analiticas-tareas-competencias. **Fecha**: 2026-10-14. **Rama Git observada**: main.
**Estado**: `/speckit.implement` ejecutado el 2026-10-23. Implementación funcional entregada como módulo propio
(`src/analytics/tasks-competencies/` + `src/components/analytics/tasks-competencies/`), sin modificar los archivos
compartidos de 002 (simplificación respecto del plan original S1–S7, que preveía ampliar los archivos existentes).
Ver `quickstart.md` → "Estado de implementación" para el detalle de qué quedó cubierto, qué se simplificó y los
comandos de verificación (`npm ci && npm run typecheck && npm run lint && npm test`) que **no pudieron ejecutarse**
en el entorno de generación por falta de Node.js/npm instalado y de acceso `sudo`. Las casillas de abajo no se
marcaron una por una porque la implementación consolidó varias tareas relacionadas en archivos únicos; el mapeo
real está documentado en los comentarios de cada archivo nuevo.

**Input**: [spec](./spec.md), [plan](./plan.md), [research](./research.md), [modelo del cliente](./data-model.md),
[quickstart](./quickstart.md) y contratos de [API](./contracts/analytics-api.md), [UI](./contracts/section-ui.md) y
[cambios compartidos](./contracts/shared-changes.md). Constitution v0.2.1 (borrador).

**Prerrequisitos**: plan.md, spec.md, research.md, data-model.md, contracts/ (todos presentes).

**Tests**: se incluyen porque spec (SC-001–SC-014), plan (matriz de verificación) y research R11 exigen
comprobación por mocks (MSW) y, aparte, por integración real. Escribir primero los casos indicados, comprobar que
fallan por comportamiento ausente y validarlos después de implementar. No añadir frameworks.

**Organización**: por historia de usuario del spec; cada fase es un incremento verificable por separado.

## Formato, alcance y reglas

Formato obligatorio: **- [ ] Tnnn [P?] [USn?] Descripción con rutas exactas**.
Las rutas son relativas a `FrontAdmin/`. IDs locales de 003; las tareas de 001 y 002 se citan con prefijo
**001:Tnnn** / **002:Tnnn** (ver [tasks de 001](../001-acceso-panel/tasks.md) y [tasks de 002](../002-analiticas-actividad/tasks.md)).

- **[P]**: archivos distintos y sin dependencia pendiente. Nunca en paralelo: `TasksCompetenciesSection.tsx`,
  `resources.ts`, `availability.ts`, `queries.ts`/`reducer.ts` ni los mismos tests/handlers.
- **[USn]**: solo en fases de historia. Setup, fundamento y cierre no llevan etiqueta.
- **Entrega parcial (hoy)**: TC3 operativo; TC1, TC2, TC4, TC5 y TC6 "No disponible por ahora" **sin consultar**.
- **CONDICIONADA** = habilitación futura de un bloque. No ejecutar ni marcar completa hasta cerrar su gate con la
  evidencia de [analytics-api.md](./contracts/analytics-api.md). No bloquea el cierre parcial. Qué **no** habilita:
  campo numérico presente, `0`, valor plausible, versión de API, variable de entorno, forma de la respuesta o pruebas solo con mocks.
- Gates: TC1/TC2 → **P3**; TC4 → **P4 + E4**; TC5 → **TC4 + E2 + P3**; TC6 → **TC4 + E3 + P3**.
  P1 (CORS) condiciona la integración real de TC3. P9 y E1 no bloquean.
- No hay tareas para corregir SQL, CORS, Redis, ETL ni Firestore: lo entregan APIAdmin/ETL/App/QA. No se modifica la spec ni
  `docs/contrato-apiadmin.md`. 001 y 002 existen solo como diseño: todo lo que 003 consuma de ellos se **verifica**, no se asume.
- Fixtures simuladas identificadas como tales; nunca fallback de runtime ni sustituto de la API real.
- Sin dependencias de runtime nuevas (plan, Technical Context).

## Phase 1: Setup y preparación compartida

**Propósito**: comprobar la base de 001/002 y preparar el trabajo propio de 003 sin duplicar sesión, cliente ni coordinador.

- [ ] T001 Auditar la entrega de 001 y 002 en package.json, lockfile, src/api/client.ts, src/session/SessionProvider.tsx, src/analytics/{types,reducer,queries,availability,adapters,formatters,filters}.ts, src/analytics/AnalyticsProvider.tsx, src/pages/DashboardPage.tsx y src/components/analytics/{MetricBlock,MetricValue,BlockState,DataTable,HorizontalBarChart}.tsx; registrar disponibilidad/desvíos en specs/003-analiticas-tareas-competencias/quickstart.md (tabla de prerrequisitos). Referenciar 001:T001–T017 y 002:T005, T009, T011, T012, T014–T018, T054, T055, T017 sin confundir tareas escritas con implementación terminada.
- [ ] T002 Tras entregar 001/002, **verificar** que src/api/client.ts expone `requestProtected(path, { query?, signal, expectedGeneration }): Promise<unknown>` con `query: Record<string, string | number>` y que el snapshot trae `generation`, `adminId`, `timezone`, `rol` y `sessionAbortSignal` (research R1, shared-changes "Capacidades de 001"). 003 solo las consume; si falta algo registrar el desvío y resolverlo en las tareas de 001, no en archivos de 003.
- [ ] T003 Crear tests/msw/tasks-competencies-handlers.ts y registrarlo en tests/setup.ts sobre el harness de 001/002 (002:T003) sin pisar los handlers existentes: `GET /api/admin/analytics/tasks/by-status`, `/tasks/summary` y `/challenges/summary` con fixtures **explícitamente simuladas** (ejemplos de spec: `{completed 2, in_progress 1}`, `0,6/0,4/0,2`, `2/0,5/0,3`), delay, error 5xx/401/403/422 (`detail` texto y lista) y contador de solicitudes por endpoint y por `status`.
- [ ] T004 Registrar en specs/003-analiticas-tareas-competencias/quickstart.md y contracts/analytics-api.md el estado y responsable de P1, P3, P4, E1, E2, E3, E4, P9 y de los puntos abiertos PA-1 a PA-4 de plan.md, separando evidencia simulada / real / manual y revisión de backend / contrato. Sin decidir negocio ni tocar APIAdmin, ETL ni Firestore.

**Checkpoint**: base y tooling identificados. El fundamento puede probarse con mocks aunque P1, P3 y P4 sigan abiertos; T002 solo es gate de integración real.

## Phase 2: Fundamento de la sección (cambios S1–S7 y piezas comunes)

**Propósito**: tipos, disponibilidad, recursos compartidos, validación, formato y contenedor antes de cualquier bloque.
Los cambios en archivos de 002 son los registrados en [shared-changes.md](./contracts/shared-changes.md) (S1–S7); no se hace ningún otro.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta completar esta fase.

- [ ] T005 Ampliar src/analytics/types.ts (S1) según data-model.md §§1–4: `TcMetricId = "TC1".."TC6"`, `GateId = "P3" | "P4" | "E2" | "E3" | "E4"`, `TcAvailability` (unión `{ enabled: false; gates; pendingKind: "calc" | "model" | "individual" } | { enabled: true; reviewRef: string }`), `TaskGroup`, `TaskStatusFilter`, `ResourceId`, `ScopedKey = \`${generation}:${adminId}:${timezone}|${canonicalKey}\``, `StatusRow { sourceIndex; raw: string | null; label; count }`, `TcResult` por bloque y `TcBlockView` (unavailable/loading/ready+`stale?`/empty/error con `client`/invalidResponse). Invariante: `enabled: true` sin `reviewRef` no compila. Promises/AbortControllers fuera del reducer.
- [ ] T006 [P] Escribir tests/unit/tc-availability.test.ts: estado inicial (TC3 enabled; TC1, TC2, TC4, TC5, TC6 disabled con gates P3 / P3 / P4+E4 / P3+P4+E2+E4 / P3+P4+E3+E4 y pendingKind calc/calc/model/individual/individual); `// @ts-expect-error` para `enabled: true` sin `reviewRef`; un bloque disabled no tiene estado de carga ni de resultado y no emite solicitudes; no existe selector de TC2 mientras TC2 esté disabled. Prepara T007; depende de T005.
- [ ] T007 Implementar el registro de disponibilidad: ampliar src/analytics/availability.ts (S3) para aceptar métricas con `gates` y la unión `enabled`/`reviewRef` (hoy `reason: "P2" | "P7"`), y crear src/analytics/tasks-competencies/availability.ts con TC1–TC6 como **única fuente**, cerrada por defecto, TC3 `enabled: true` con `reviewRef` a contracts/analytics-api.md (§TC3) y los demás `enabled: false`. Incluir los mensajes exactos de analytics-api.md ("No disponible por ahora: el cálculo del promedio está en revisión" / "…las competencias todavía no se incluyen en las estadísticas" / "…la app todavía no registra el progreso de los desafíos por usuario"). Sin variable de entorno, flag remoto ni detección por forma de respuesta (FR-017). Pasar T006; depende de T005/002:T007.
- [ ] T008 [P] Escribir tests/unit/tc-resources.test.ts: key canónica `${r}?status=${status}` o `challenges-summary`; `tasks-summary` con `status: "all"` (TC1) y `TaskGroup` (TC2), `tasks-by-status` con `TaskStatusFilter`; `ScopedKey` distinto al cambiar generation/adminId/timezone; lista de suscriptores por recurso y que los bloques `disabled` no cuenten como suscriptores. Depende de T005.
- [ ] T009 Crear src/analytics/tasks-competencies/resources.ts: `ResourceId`, función de key canónica, `ScopedKey`, registro recurso → bloques suscriptores habilitados (TC1→`tasks-summary?status=all`; TC2→`tasks-summary?status=<group>`; TC3→`tasks-by-status?status=<filter>`; TC4–TC6→`challenges-summary`) y proyección por suscriptor. Registro de endpoints/adapters se completa en cada historia. Pasar T008; depende de T005/T007.
- [ ] T010 [P] Escribir tests/unit/tc-adapters-common.test.ts para los validadores comunes (data-model §3): **Conteo** "entero seguro `>= 0`; sin strings" (`4.0` válido; `4.5`, `-1`, `NaN`, `"2"`, booleano, ausente inválidos). **Promedio** "número finito `>= 0` o string `/^\d+(\.\d+)?$/` normalizada; `null` válido; otro tipo, negativo, `NaN`, ausente: inválido" (incluye `"0.6000000000000000"`); nunca se convierte a 0. Entrada siempre `unknown`. Prepara T011; depende de T005.
- [ ] T011 Ampliar src/analytics/adapters.ts (S5) con `readCount(value)` y `readAverage(value, { allowNumericString })`: normalización de string numérica solo en promedios (PA-2), conteos estrictos, `null` de promedio → "sin datos", `invalidResponse` para el resto; sin casts que oculten inválidos y sin alterar el comportamiento de las métricas de 002 (la opción es por campo, no global). Pasar T010; depende de 002:T018.
- [ ] T012 [P] Escribir tests/unit/tc-formatters.test.ts (R9, FR-040): `0,6` → "0,6"; `0,333` → "0,33"; `0,004` → "Menos de 0,01"; `0` → "0"; `2.0` conteo → "2"; separador de miles `1.234`; concordancia de unidad: `1` → "1 tarea por usuario" / "1 competencia", `0`, `0,5` y "Menos de 0,01" en plural ("0,5 competencias por usuario"). Prepara T013; depende de T005.
- [ ] T013 Ampliar src/analytics/formatters.ts (S5) con `formatAverage(value, maxFractionDigits)` y la regla "Menos de 0,01" para `0 < v < 0,01` (el `formatAverage` actual de 002 usa hasta un decimal: no cambiar sus llamadas existentes) y crear src/analytics/tasks-competencies/formatters.ts con las unidades "tareas", "tareas por usuario", "competencias", "competencias por usuario", "desafíos completados por usuario" y su concordancia (singular solo con el entero 1). `Intl.NumberFormat("es-AR")`; sin recalcular. Pasar T012; depende de 002:T013.
- [ ] T014 Escribir tests/integration/analytics-resources.test.tsx con cliente controlado y registro de disponibilidad inyectable (para habilitar TC1/TC2/TC4–TC6 **solo dentro del test**, sin tocar producción): un recurso compartido se solicita una vez para N suscriptores y con StrictMode/`ensureLoaded` idempotente; fallo HTTP del recurso (red/5xx/403/422) → todos los suscriptores habilitados reciben el mismo error; campo inválido → solo el bloque propietario pasa a `invalidResponse`; bloque disabled nunca consulta ni valida su campo; TC1 (`status=all`) sigue independiente de TC2; 20 cambios de filtro con respuestas desordenadas gana la última (SC-009); respuesta con `scope`/`key`/`requestId` viejo no cambia estado; `finally` no elimina un `requestId` posterior. Prepara T015; depende de T009.
- [ ] T015 Ampliar src/analytics/reducer.ts y queries.ts (S2): unidad en vuelo = `scope + resourceKey` con suscriptores por bloque, un solo `requestId` vigente por `resourceKey`, una proyección por suscriptor habilitado con el mismo `consultedAt`, error HTTP compartido / error de campo individual, `stale` solo para red/5xx de la **misma key** con éxito previo (conserva `consultedAt` anterior), `invalidResponse` y 4xx nunca conservan datos (FR-035), guards de scope/key/requestId también en errores y vaciado total + aborto al cambiar `generation`. Consultar exige bloque habilitado **y** adapter registrado. Sin polling, TTL cliente, retry automático ni refetch por foco. Pasar T014; depende de T009/002:T009/002:T011.
- [ ] T016 [P] Escribir tests/unit/tc-filters.test.ts (S6): filtros de enumeración cerrada `tc2: TaskGroup` (default `completed`, sin opción `all`) y `tc3: TaskStatusFilter` (default `all`), siempre válidos, sin borrador ni botón "Consultar", cada uno afecta solo a su bloque y no cancela ni reconsulta a los demás. Depende de T005.
- [ ] T017 Ampliar src/analytics/filters.ts (S6) y query-keys.ts con los filtros `tc2`/`tc3` (valores cerrados `all|completed|not-completed`; TC2 sin `all`), aplicados al elegir, perdidos al recargar/logout/cambio de administrador. Una key sin éxito pasa a `loading` sin mostrar el resultado de otra key; una key con éxito en memoria se muestra sin reconsultar (sin TTL). Pasar T016; depende de T009/002:T024.
- [ ] T018 Ampliar src/analytics/AnalyticsProvider.tsx (S7): estado único para ambas secciones; la limpieza de sesión (logout, expiración, 401 vigente, cambio de `adminId`/`timezone`/generación) vacía resultados y aborta consultas de la sección; sin `localStorage`/`sessionStorage`/IndexedDB para analíticas. Depende de T015/002:T012.
- [ ] T019 [P] Ampliar src/components/analytics/BlockState.tsx para `TcBlockView`: `unavailable` (título + mensaje, sin valor, sin "Reintentar", sin "Última consulta"), `empty` (TC3), `error.client` (4xx distinto de 401/403), promedio `null` → "Sin datos para calcular el promedio" con hora de consulta, `stale`, `invalidResponse` → "No se pudo interpretar la respuesta". Textos en español sin nombres de campo, SQL, ETL, endpoints, códigos ni caché (FR-042). Depende de T005/002:T014.
- [ ] T020 Crear src/components/analytics/tasks-competencies/TasksCompetenciesSection.tsx y su CSS Module: `h2` exactamente "Tareas y competencias", aviso "Los datos se sincronizan desde la app cada 12 horas" y leyenda "Todo el historial disponible"; contenedor de seis bloques TC1–TC6 en ese orden, cada uno una región con título propio, resuelto por el registro de T007. Sin fetch ni autenticación propios. Depende de T007/002:T015.
- [ ] T021 Modificar src/pages/DashboardPage.tsx (S4) para aceptar **secciones registradas**: monta "Actividad y uso" de 002 sin cambios y la sección de T020, un solo "Actualizar" que itera los bloques habilitados de todas las secciones y nunca los `disabled`. Sin render ni solicitudes antes de `authenticated`; sin ruta nueva (FR-001). Depende de T018/T020/002:T017.

**Checkpoint**: fundamento verificable con mocks. Sección visible con los seis bloques aún vacíos de contenido; ningún bloque consulta sin adapter. No crear sesión, rutas ni cliente HTTP.

## Phase 3: US1 — Ver las tareas por estado (P1) 🎯 MVP

**Objetivo**: TC3 operativo (único bloque habilitado hoy), con filtro propio, barras + tabla, vacío y error aislados.
**Prueba independiente**: tres filtros con `{completed 2, pending 1, null 1}`, `items: []`, estado desconocido, estado ausente, respuesta inválida, API apagada y 20 cambios de filtro.

- [ ] T022 [P] [US1] Escribir tests/unit/tc-adapter-tasks-by-status.test.ts: válidos (`{status_filter, items:[{status,count}]}`; `count: 4.0` → 4; `status: null`; `items: []` vacío válido); inválidos (`items` ausente o no array; `count` `1.5`, `-1`, `"2"`, `NaN`; `status` numérico; `status_filter` ausente o distinto del solicitado). "Un ítem inválido invalida todo TC3 (no se muestran filas parciales)." Sin sumas, porcentajes ni agrupación (FR-019). Prepara T025.
- [ ] T023 [P] [US1] Escribir tests/unit/tc-status-labels.test.ts para `labelFor` y `sortStatusRows` (FR-010/FR-011, R6): `completed`→"Completada", `pending`→"Pendiente", `null`→"No informado", otro valor tal como llega (`in_progress`, `Completed` sin normalizar); orden "`completed`, `pending`, resto por nombre ascendente (desempate `sourceIndex`), `null` al final" con `localeCompare("es-AR")`; no ordena por conteo; dos estados con el mismo rótulo visible quedan en filas separadas; un conteo `0` conserva su fila; texto vacío/espacios (PA-1) se muestra tal como llega con nombre accesible genérico. Prepara T026.
- [ ] T024 [US1] Preparar tests/integration/tc3-block.test.tsx para US1.1–9 con MSW (T003): los tres filtros, "No completadas" con `{pending 1, in_progress 3}` sin presentar el grupo como "Pendientes" (SC-002) y con la nota "incluye todos los estados distintos de completada", estado ausente solo en "Todos los estados", mensajes vacíos por filtro ("Todavía no hay tareas registradas" / "No hay tareas completadas registradas" / "No hay tareas no completadas registradas"), respuesta inválida con "Reintentar" y sin barras ni ceros, 20 cambios rápidos desordenados (SC-009), orden estable para cualquier orden recibido, ningún total/porcentaje/promedio derivado, barras y tabla con los mismos valores (SC-001, SC-011). Escribir antes de T029.
- [ ] T025 [P] [US1] Crear src/analytics/tasks-competencies/adapters/tasks-by-status.ts: entrada `unknown`; valida "`status_filter` igual al solicitado; `items` array (vacío válido); cada ítem objeto con `status: string | null` y `count` entero" usando `readCount`; emite `{ metric: "TC3", filter, rows: StatusRow[] }` con `sourceIndex`, `raw` y `count`, o `empty`/`invalidResponse`. Sin suma de conteos ni recálculo. Pasar T022; depende de T011.
- [ ] T026 [P] [US1] Crear src/analytics/tasks-competencies/status-labels.ts con `labelFor`, la tabla de rótulos (se amplía solo cuando E1 documente la lista cerrada) y la función pura `sortStatusRows`. Pasar T023; depende de T005.
- [ ] T027 [US1] Registrar `GET /api/admin/analytics/tasks/by-status` con `query { status }` en src/analytics/tasks-competencies/resources.ts y queries.ts (adapter T025 + `sortStatusRows` en la proyección), recurso `tasks-by-status?status=<all|completed|not-completed>` sin compartir con otros bloques. Depende de T015/T025/T026.
- [ ] T028 [P] [US1] Crear src/components/analytics/tasks-competencies/TaskStatusFilter.tsx y su CSS Module: control nativo con etiqueta visible "Estado de las tareas" y lista de opciones por propiedad (TC3: "Todos los estados" / "Completadas" / "No completadas"; TC2 la reutilizará sin "Todos"), aplicado al elegir, operable por teclado, texto del valor vigente repetido por el bloque. Depende de T017.
- [ ] T029 [US1] Crear src/components/analytics/tasks-competencies/Tc3TasksByStatusBlock.tsx: título "Tareas por estado", unidad "tareas", alcance "Todo el historial disponible" y filtro vigente en texto; barras con `HorizontalBarChart` (valor visible junto a cada barra, decorativas fuera del árbol accesible) + `DataTable` con `caption` (métrica, unidad, filtro), `th scope` y el mismo orden; una fila por estado, sin "Otros" ni agrupación y con el contenedor desplazable; estados carga/vacío/error/stale/inválido vía BlockState; sin totales ni porcentajes. Pasar los casos de T024; depende de T019/T027/T028/002:T054/002:T055.
- [ ] T030 [US1] Montar TC3 en src/components/analytics/tasks-competencies/TasksCompetenciesSection.tsx con su filtro propio (default `all`, FR-007) y `ensureLoaded` al montar; cambiar el filtro de TC3 no toca los otros bloques (FR-006). Depende de T020/T029.
- [ ] T031 [US1] Ejecutar los casos preparados en T024 contra el bloque integrado y comprobar SC-001/SC-002/SC-009/SC-011 con contadores de MSW (una solicitud por selección vigente, ninguna a `/tasks/summary` ni `/challenges/summary`). Validar T030.
- [ ] T032 [US1] Crear tests/integration-real/tc3-by-status.real.test.ts, marcado como integración y omitido sin entorno: contra APIAdmin real (FastApi) con el dataset del ejemplo (`Completada 2`, estado distinto 1) los tres filtros, `items: []`, orden determinista, segunda carga con caché de servidor con mismos valores y orden, y preflight CORS real desde `http://localhost:5173` (P1). Registrar resultado y fecha en specs/003-analiticas-tareas-competencias/quickstart.md §B. Requiere T002, P1 verificado y entorno; no sustituye a T031 y no bloquea las pruebas con mocks.

**Checkpoint**: US1 es el MVP. SC-001/SC-002 con mocks; la evidencia real queda en T032.

## Phase 4: US2 — Promedios de tareas por usuario (P1, bloqueada por P3)

**Objetivo actual**: TC1 y TC2 "No disponible por ahora", sin consulta ni valor ni selector.
**Prueba independiente actual**: cero solicitudes a `/tasks/summary` al montar, filtrar, reintentar y actualizar; TC3 sigue funcionando.
**Prueba futura**: ejemplo de tareas (5 usuarios, 3 tareas) → `0,6`, `0,4`, `0,2`; `null`; `0`; campos independientes.

### Entrega parcial: ejecutar sin P3

- [ ] T033 [US2] Escribir tests/integration/tc-unavailable-tasks.test.tsx para US2.1–2 y SC-004: TC1 y TC2 muestran "No disponible por ahora: el cálculo del promedio está en revisión" y la definición esperada ("contará a todos los usuarios registrados, incluso a los que no tienen tareas"); **cero** solicitudes a `/tasks/summary` al montar, al cambiar el filtro de TC3, con "Actualizar" y con intento de "Reintentar"; sin valor, sin "0", sin "Sin datos", sin selector de TC2, sin "Reintentar" ni "Última consulta"; TC3 funciona con normalidad. Escribir antes de T034–T036.
- [ ] T034 [P] [US2] Crear src/components/analytics/tasks-competencies/Tc1AvgTasksBlock.tsx y su CSS Module: título "Promedio de tareas registradas por usuario", unidad "tareas por usuario", render del estado `unavailable` desde el registro (T007) con gates en texto sin jerga. Sin modo habilitado todavía. Depende de T019.
- [ ] T035 [P] [US2] Crear src/components/analytics/tasks-competencies/Tc2AvgGroupTasksBlock.tsx y su CSS Module con el mismo criterio: título provisional neutro mientras esté `unavailable`, sin `TaskStatusFilter` montado (FR-017) y sin renombrar el cálculo actual (no ofrecerlo como "promedio entre usuarios con al menos una tarea"). Depende de T019.
- [ ] T036 [US2] Integrar TC1 y TC2 no disponibles en TasksCompetenciesSection.tsx. Pasar T033; validar SC-004 para `/tasks/summary`. Depende de T030/T034/T035.

### Ampliación futura: gate G-P3 (TC1 y TC2)

G-P3 exige P3 aplicado, contrato §6 actualizado con revisión fechada y evidencia del ejemplo de tareas. **Saltar T037–T045 en el recorrido parcial**; continuar con US4.

- [ ] T037 [US2] CONDICIONADA G-P3: verificar y registrar en specs/003-analiticas-tareas-competencias/contracts/analytics-api.md y quickstart.md §C: `backendRevision`, `contractRevision`, evidencia, responsable y fecha; ejemplo `0,6` / `0,4` / `0,2`, `dim_users` vacío → `null`, caché vacía y poblada. Esta tarea cierra el gate; sin evidencia válida mantener T038–T045 bloqueadas y no corregir la API.
- [ ] T038 [P] [US2] CONDICIONADA G-P3: escribir tests/unit/tc-adapter-tasks-summary.test.ts: TC1 lee `avg_tasks_per_user` (promedio/`null`/string numérica `"0.6000000000000000"`/inválidos) sin depender del eco; TC2 lee `avg_completed_tasks_per_user` y exige `status_filter` presente e igual al solicitado, si no `invalidResponse`; campo de TC2 ausente o no numérico invalida solo a TC2 y TC1 conserva su valor (US2.10); `0`, `null` e inválido son tres resultados distintos. Prepara T040.
- [ ] T039 [US2] CONDICIONADA G-P3: preparar tests/integration/tc-averages.test.tsx con MSW **explícitamente simulado** y registro inyectable (no certifica P3) para US2.3–10: `0,6`, `0,4` con título "Promedio de tareas completadas por usuario", `0,2` con "Promedio de tareas no completadas por usuario" (no "0,5"), `0`, `null` → "Sin datos para calcular el promedio", `0,004` → "Menos de 0,01 tareas por usuario", TC1 no cambia al mover el filtro de TC2 ni cuando TC2 falla, TC1 consulta `status=all` propio. SC-005, SC-007.
- [ ] T040 [P] [US2] CONDICIONADA G-P3: crear src/analytics/tasks-competencies/adapters/tasks-summary.ts con las proyecciones TC1 (`{ metric: "TC1", avgTasksPerUser }`) y TC2 (`{ metric: "TC2", group, avgGroupTasksPerUser }`) usando `readAverage(..., { allowNumericString: true })`. `avg_completed_tasks_per_user` solo puede aparecer en este archivo (R4/D-4): con `not-completed` contiene el promedio de **no completadas**. Pasar T038; depende de T011.
- [ ] T041 [US2] CONDICIONADA G-P3: registrar `GET /api/admin/analytics/tasks/summary` con `query { status }` en resources.ts y queries.ts: recurso `tasks-summary?status=all` (TC1) y `tasks-summary?status=<completed|not-completed>` (TC2), independientes entre sí; el filtro `tc2` cambia solo la key de TC2. Mantener availability en false. Depende de T037/T040.
- [ ] T042 [US2] CONDICIONADA G-P3: completar Tc1AvgTasksBlock.tsx para el modo habilitado: valor formateado + "tareas por usuario" concordado, `0` como valor, `null` como "Sin datos para calcular el promedio" con hora de consulta, "Todo el historial disponible" y "Última consulta". Depende de T013/T041.
- [ ] T043 [US2] CONDICIONADA G-P3: completar Tc2AvgGroupTasksBlock.tsx para el modo habilitado: `TaskStatusFilter` con solo "Completadas" (default) y "No completadas" (FR-007, sin "Todas"), título según `group` del adapter (nunca el nombre del campo crudo), filtro vigente en texto y estados comunes. Depende de T028/T041.
- [ ] T044 [US2] CONDICIONADA G-P3: ejecutar los casos de T039 y habilitar TC1 y TC2 **de forma deliberada** en src/analytics/tasks-competencies/availability.ts con `enabled: true` y `reviewRef` a la evidencia de T037, en un único commit. No habilitar TC4–TC6 ni adivinar por payload. FR-017.
- [ ] T045 [US2] CONDICIONADA G-P3: ejecutar specs/003-analiticas-tareas-competencias/quickstart.md §C (TC1/TC2) contra APIAdmin real con caché vacía y poblada y registrar `0,6`/`0,4`/`0,2`, `null`, mensaje y fecha; rerun de T033 adaptado al modo habilitado (TC1/TC2 ya no son "No disponible"). SC-005.

**Checkpoint (parcial)**: TC1/TC2 no disponibles y sin tráfico; TC3 intacto.

## Phase 5: US4 — Estados, errores, reintento, actualización y convivencia (P1)

**Objetivo**: cada bloque carga, falla y se reintenta por separado; la sección convive con "Actividad y uso".
**Prueba independiente**: fallos por bloque, pérdida de red, 401, 403, 422 y logout con ambas secciones visibles.

- [ ] T046 [US4] Preparar tests/integration/tc-states.test.tsx para US4.1–7 (MSW; bloques habilitados adicionales solo con registro inyectable): falla de TC3 (5xx) no afecta al resto de ambas secciones y "Reintentar" repite solo TC3 (SC-008); endpoint compartido con 5xx → los bloques suscriptores muestran error cada uno con su "Reintentar" y TC3 no se afecta; "Actualizar" reconsulta solo bloques habilitados con sus filtros y nunca los disabled ni dispara ETL; falla de red/5xx con éxito previo de la misma key → dato visible + "Los datos pueden estar desactualizados" (+ "No se pudo conectar." si fue red) + "Última consulta" original + "Reintentar"; respuesta inválida o 4xx → solo error; filtro sin éxito previo → solo error; "Última consulta: DD/MM/AAAA HH:MM" por bloque y aviso de 12 h. Escribir antes de T049–T051.
- [ ] T047 [P] [US4] Escribir tests/integration/tc-session.test.tsx (MSW + contrato de 001): 401 vigente cierra según 001 una sola vez y un 401 de generación vieja no cierra una sesión nueva; 403 muestra "No tenés permiso para esta acción" en el bloque sin cerrar sesión; 422 con `detail` texto y con lista normalizados a español; logout/expiración/cambio de administrador con consulta en vuelo → respuesta descartada y ningún resultado visible ni restaurado; recarga sin analíticas recuperadas; ninguna escritura de estas analíticas en `localStorage`, `sessionStorage` ni IndexedDB (SC-013). Prepara T049/T051.
- [ ] T048 [P] [US4] Escribir tests/unit/tc-copy.test.ts (FR-042, SC-014): búsqueda automatizada en todos los textos de la sección de APIAdmin, ETL, endpoint, Redis, Firestore, caché, TTL, nombres de campos crudos (`avg_*`, `total_challenges`, `status_filter`), SQL y códigos; y comprobación de que no hay acciones de crear, editar ni eliminar ni títulos, ids de usuario, listados ni rankings (FR-004). Depende de T019.
- [ ] T049 [US4] Crear src/analytics/tasks-competencies/error-messages.ts: mapeo `ApiError.kind` → `TcBlockView.error` (`network`, `server`, `forbidden`, `client`; `invalidResponse` aparte; `unauthorized` lo maneja 001 y no es estado de bloque) y mensajes en español sin detalle interno; normalización de `detail` string o lista. Usado por BlockState y por queries.ts. Pasar los casos de T047; depende de T015/T019.
- [ ] T050 [US4] Completar el estado de bloque en TasksCompetenciesSection.tsx y BlockState.tsx: "Reintentar" local por bloque, aviso `stale` con hora original, "Última consulta" propia, `role="status"`/`role="alert"` solo en el bloque afectado y sin cifras provisionales de otra selección. Reutilizar `QueryTimestamp` y `DataFreshnessNotice` de 002 (002:T033, T034). Depende de T030/T049.
- [ ] T051 [US4] Completar "Reintentar" y "Actualizar" para recursos compartidos en AnalyticsProvider.tsx y queries.ts (PA-3, shared-changes): "Reintentar" repite el recurso **una vez** y su respuesta válida alimenta a los bloques habilitados que lo comparten con el mismo `consultedAt`; "Actualizar" inicia en paralelo los bloques habilitados con adapter registrado, comparte `inFlight`, omite los disabled y publica cada respuesta sin barrera global. Mientras TC5/TC6 estén disabled esto no es observable (TC4 es el único suscriptor). Sin ETL/polling/retry automático. Depende de T015/T021.
- [ ] T052 [US4] Ejecutar los casos de T046 y T047 y T048; registrar resultado en specs/003-analiticas-tareas-competencias/quickstart.md §A (puntos 4, 5 y 8). SC-008, SC-013, SC-014.

**Checkpoint**: entrega parcial funcional: TC3 operativo, los demás no disponibles, estados y sesión verificados.

## Phase 6: US3 — Competencias y desafíos completados (P2, bloqueada por P4/E2/E3/E4)

**Objetivo actual**: TC4, TC5 y TC6 "No disponible por ahora", sin consulta ni valor.
**Prueba independiente actual**: cero solicitudes a `/challenges/summary` en montaje, filtro, "Reintentar" y "Actualizar"; ni "0" ni "Sin datos"; sin datos de grupos ni membresías.
**Prueba futura**: ejemplo de competencias (10 usuarios, 5 participan, 3 completan, una competencia sin participantes) → `2`, `0,5`, `0,3`.

### Entrega parcial: ejecutar sin P4

- [ ] T053 [US3] Escribir tests/integration/tc-unavailable-challenges.test.tsx para US3.1–2 y US3.7, SC-003, SC-004: TC4 muestra "No disponible por ahora: las competencias todavía no se incluyen en las estadísticas"; TC5 y TC6 "No disponible por ahora: la app todavía no registra el progreso de los desafíos por usuario"; **cero** solicitudes a `/challenges/summary` (aunque el mock devuelva `total_challenges: 0` y promedios `null`); sin "0", sin "Sin datos", sin valor, sin "Reintentar" ni "Última consulta"; tareas siguen funcionando; no se sustituye con datos de grupos o membresías (FR-031). Escribir antes de T054–T057.
- [ ] T054 [P] [US3] Crear src/components/analytics/tasks-competencies/Tc4CompetenciesBlock.tsx y su CSS Module: título "Competencias", unidad "competencias", estado `unavailable` desde el registro. Depende de T019.
- [ ] T055 [P] [US3] Crear src/components/analytics/tasks-competencies/Tc5ParticipationBlock.tsx y su CSS Module: título "Competencias en las que participa cada usuario (promedio)", unidad "competencias por usuario", `unavailable`. Depende de T019.
- [ ] T056 [P] [US3] Crear src/components/analytics/tasks-competencies/Tc6CompletedChallengesBlock.tsx y su CSS Module: título "Desafíos completados por usuario (promedio)", unidad "desafíos completados por usuario", `unavailable`. Depende de T019.
- [ ] T057 [US3] Integrar TC4, TC5 y TC6 no disponibles en TasksCompetenciesSection.tsx; pasar T053 y verificar SC-004 para `/challenges/summary`. Depende de T036/T054/T055/T056.

### Ampliación futura: gates G-TC4, G-TC5 y G-TC6 (por métrica, FR-029)

TC4 requiere P4 + E4 y **no** P3; TC5 requiere además E2 + P3; TC6 requiere además E3 + P3. Que la respuesta traiga los tres campos no habilita los demás.
**Saltar T058–T068 en el recorrido parcial**; continuar con US5.

- [ ] T058 [US3] CONDICIONADA G-TC4: verificar y registrar en analytics-api.md y quickstart.md §C la evidencia de P4 + E4 (modelo de competencia, ETL cargado, identidad de instancia, contrato Firestore actualizado, revisión fechada): ejemplo de competencias → `2` (no 5, no 1). Sin evidencia válida mantener T059–T068 bloqueadas.
- [ ] T059 [P] [US3] CONDICIONADA G-TC4: escribir tests/unit/tc-adapter-challenges-summary.test.ts: TC4 "`total_challenges` entero" (`0` válido y distinto de "Sin datos"; `2.0` → 2; string/decimal/negativo/ausente inválidos); TC5/TC6 `readAverage` con `null` válido; "los campos no leídos (por ejemplo `avg_*` en el recurso de TC4) no se validan ni se muestran mientras su bloque esté `disabled`"; un campo inválido invalida solo a su bloque. Prepara T060.
- [ ] T060 [P] [US3] CONDICIONADA G-TC4: crear src/analytics/tasks-competencies/adapters/challenges-summary.ts con proyecciones TC4/TC5/TC6 independientes; ninguna deriva de otra (FR-027). Pasar T059; depende de T011.
- [ ] T061 [US3] CONDICIONADA G-TC4: registrar `GET /api/admin/analytics/challenges/summary` (sin parámetros) en resources.ts y queries.ts como recurso `challenges-summary` compartido por TC4–TC6; solo se proyectan los suscriptores habilitados. Mantener availability en false. Depende de T058/T060.
- [ ] T062 [US3] CONDICIONADA G-TC4: completar Tc4CompetenciesBlock.tsx habilitado: `0` → "0 competencias" con "Todavía no hay competencias" como valor válido, concordancia singular/plural, estados comunes. Preparar y pasar en tests/integration/tc-challenges.test.tsx (MSW simulado, registro inyectable) los casos de US3.3–6: solo TC4 habilitada y respuesta con los tres campos → TC5/TC6 siguen "No disponible" y no muestran valores. Depende de T061.
- [ ] T063 [US3] CONDICIONADA G-TC4: habilitar TC4 deliberadamente en availability.ts con `reviewRef` de T058, en un único commit. FR-029.
- [ ] T064 [US3] CONDICIONADA G-TC5: verificar y registrar la evidencia de TC4 + E2 + P3 (participaciones cargadas desde el contrato, no inferidas por membresía): `5 ÷ 10 = 0,5` (no `1,0` ni `0,1`); completar Tc5ParticipationBlock.tsx habilitado (`0` válido, `null` → "Sin datos para calcular el promedio", unidad concordada). Depende de T063/T037.
- [ ] T065 [US3] CONDICIONADA G-TC5: habilitar TC5 en availability.ts con `reviewRef` de T064 y pasar los casos de TC5 de tests/integration/tc-challenges.test.tsx. Depende de T064.
- [ ] T066 [US3] CONDICIONADA G-TC6: verificar y registrar la evidencia de TC4 + E3 + P3 (evidencia individual de finalización; la finalización grupal no cuenta): `3 ÷ 10 = 0,3` (no `0,6` ni `3`); completar Tc6CompletedChallengesBlock.tsx habilitado. Depende de T063/T037.
- [ ] T067 [US3] CONDICIONADA G-TC6: habilitar TC6 en availability.ts con `reviewRef` de T066 y pasar los casos de TC6 de tests/integration/tc-challenges.test.tsx. Depende de T066.
- [ ] T068 [US3] CONDICIONADA G-TC4–TC6: ejecutar quickstart.md §C (TC4–TC6) contra APIAdmin real y registrar `2`, `0,5`, `0,3`, título/unidad/ayuda que distinguen competencias, participaciones y finalizaciones (US3.6) y fecha. SC-006.

## Phase 7: US5 — Uso en celular y con teclado (P2)

**Objetivo**: la sección se lee y opera a 320, 768 y 1280 px y solo con teclado, sin depender del color.
**Prueba independiente**: recorrido manual + pruebas automáticas de accesibilidad.

- [ ] T069 [US5] Escribir tests/a11y/tc-section.a11y.test.tsx con vitest-axe sobre la sección con TC3 habilitado y los demás no disponibles (y con registro inyectable de todos habilitados): sin violaciones; `table` con `caption` (métrica, unidad, filtro) y `th scope`; barras fuera del árbol accesible; `role="status"`/`role="alert"` sin re-anunciar bloques no afectados; selectores con etiqueta asociada; orden de tabulación = orden visual. Escribir antes de T070/T071.
- [ ] T070 [US5] Ajustar TasksCompetenciesSection.module.css y los CSS Modules de los bloques y de TaskStatusFilter con los tokens de 001 (crema, azul oscuro, azul claro): `min-width: 0`, apilado desde 320 px, tabla/barras con contenedor propio desplazable con `tabindex="0"` y nombre accesible solo si desborda, foco visible; sin desplazamiento horizontal de página. FR-041, SC-012.
- [ ] T071 [US5] Completar teclado, semántica y no-dependencia del color en TasksCompetenciesSection.tsx, Tc3TasksByStatusBlock.tsx y TaskStatusFilter.tsx: significado por texto además de color, valor visible junto a cada barra, filtro operable sin mouse, sin hover como único medio. Pasar T069.
- [ ] T072 [US5] Ejecutar quickstart.md §D: teclado completo, foco visible, lector de pantalla en la tabla de TC3, 320 / 768 / 1280 px sin desplazamiento horizontal de página, textos sin nombres internos; registrar resultado y fecha. US5.1–4, SC-012.

## Phase 8: Polish y cierre

**Propósito**: integridad transversal, trazabilidad y documentación.

- [ ] T073 [P] Escribir y ejecutar tests/unit/tc-integrity.test.ts (FR-021, FR-022, SC-007): inspección estática de que `avg_completed_tasks_per_user` solo aparece en adapters/tasks-summary.ts; ningún módulo suma, divide ni combina campos de respuestas distintas ni modifica un denominador; ningún acceso a `localStorage`/`sessionStorage`/IndexedDB desde src/analytics/tasks-competencies/; ninguna lectura de `import.meta.env` para habilitar bloques.
- [ ] T074 Actualizar specs/003-analiticas-tareas-competencias/contracts/shared-changes.md marcando S1–S7 como aplicados (con referencia a T005–T021, T051) y el estado de PA-1 a PA-4; actualizar quickstart.md con la fecha y el resultado de cada escenario A/B/C/D ejecutado. Sin tocar la spec ni docs/contrato-apiadmin.md.
- [ ] T075 Ejecutar typecheck, lint y la suite completa de Vitest (unit, integración con MSW, a11y) con los comandos de 001/002; confirmar que 002 no se rompió (sus bloques, filtros, estados y consultas intactos, FR-001) y que las pruebas `integration-real` y las CONDICIONADAS no corren sin entorno ni evidencia. Comprobar la matriz de trazabilidad de plan.md (FR-001–FR-042, SC-001–SC-014).

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias.
- **Fundamento (Phase 2)**: depende de Setup y **bloquea todas las historias**.
- **US1 (Phase 3)**: tras el fundamento; es el MVP.
- **US2 parcial (Phase 4)**: tras T030 (necesita la sección con TC3); independiente del resto de US1.
- **US4 (Phase 5)**: tras US1 (necesita un bloque real); T051 además necesita T021.
- **US3 parcial (Phase 6)**: tras T036.
- **US5 (Phase 7)**: tras US1 (mínimo) y mejor tras US2/US3 parciales para recorrer los seis bloques.
- **Polish (Phase 8)**: tras las fases deseadas.
- **CONDICIONADAS** (T037–T045, T058–T068): solo con su gate cerrado; nunca bloquean el cierre parcial.

### Grafo resumido

```text
Setup T001–T004
   └─> Fundamento T005–T021
          └─> US1 T022–T032 (MVP: TC3)
                 ├─> US2 parcial T033–T036 ─┐
                 ├─> US4 T046–T052 ─────────┤
                 └─> US3 parcial T053–T057 ─┴─> US5 T069–T072 ─> Polish T073–T075
   Condicionadas: G-P3 T037–T045 · G-TC4 T058–T063 · G-TC5 T064–T065 · G-TC6 T066–T067 · T068
```

### Dependencias internas clave

| Flujo | Orden |
|---|---|
| Disponibilidad | T005 → T006 → T007 |
| Recursos y coordinador | T008 → T009 → T014 → T015 → T018 / T051 |
| Validación y formato | T010 → T011 · T012 → T013 |
| Filtros | T016 → T017 → T028 |
| TC3 | T022/T023/T024 → T025/T026 → T027 → T029 → T030 → T031 |
| TC1/TC2 (parcial) | T033 → T034/T035 → T036 |
| TC4–TC6 (parcial) | T053 → T054/T055/T056 → T057 |
| Gates | T037 → T041 → T044 · T058 → T061 → T063 → T064/T066 |

### Archivos compartidos (no editar en paralelo)

`TasksCompetenciesSection.tsx` (T020, T030, T036, T050, T057, T071), `resources.ts` (T009, T027, T041, T061),
`availability.ts` (T007, T044, T063, T065, T067), `queries.ts`/`reducer.ts` (T015, T027, T041, T049, T051, T061),
`AnalyticsProvider.tsx` (T018, T051), `BlockState.tsx` (T019, T050), `DashboardPage.tsx` (T021),
`tests/msw/tasks-competencies-handlers.ts` (T003 y las ampliaciones por historia).

## Ejemplos de ejecución en paralelo

- **Fundamento** (tras T005): T006, T008, T010, T012 y T016 (tests en archivos distintos); luego T019 en paralelo con T007/T009.
- **US1**: T022, T023 y T024 (tests); luego T025 y T026 en paralelo; T028 en paralelo con T027.
- **US2/US3 parciales**: T034 y T035 en paralelo; T054, T055 y T056 en paralelo.
- **US4**: T047 y T048 en paralelo mientras se prepara T046.
- **Entre historias**: con un equipo, US2 parcial, US4 y US3 parcial pueden avanzar en paralelo tras T030 si no se tocan los archivos compartidos al mismo tiempo.

## Estrategia de implementación

1. **MVP**: Setup → Fundamento → US1 (TC3). Detenerse y validar con mocks (T031); la evidencia real (T032) llega cuando P1 esté verificado.
2. **Entrega parcial**: añadir US2 y US3 parciales (no disponibles sin consulta) y US4 (estados y sesión); luego US5 y Polish. Esto cumple SC-004 y deja la sección completa con un solo bloque habilitado.
3. **Ampliación por gates**: habilitar un bloque por vez, cada uno con su evidencia y su commit (T044, T063, T065, T067). Un gate cerrado no arrastra a los demás.
4. Mocks y APIAdmin real quedan separados: las pruebas con MSW nunca sustituyen la evidencia de un gate.

## Notas

- [P] = archivos distintos y sin dependencias pendientes. Cada tarea debe poder completarse sin contexto adicional con lo que cita.
- Confirmar que los tests fallen antes de implementar. Un commit por tarea o grupo lógico.
- Evitar: tareas vagas, conflictos en el mismo archivo, dependencias entre historias que rompan su independencia, habilitar bloques sin evidencia.
