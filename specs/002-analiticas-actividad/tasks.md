# Tasks: Analíticas de Actividad y Uso

**Feature**: 002-analiticas-actividad. **Fecha**: 2026-10-13.
**Área**: C — Notificaciones + Admin. **Rama Git observada**: main.
**Estado**: implementación por fases iniciada el 2026-10-16; ver evidencia en quickstart.md §8.

**Input**: [spec](./spec.md), [plan](./plan.md), [research](./research.md),
[modelo del cliente](./data-model.md), [quickstart](./quickstart.md), contratos de
[API](./contracts/analytics-api.md), [sesión](./contracts/session-integration.md) y
[UI](./contracts/dashboard-ui.md). Estructura basada en la plantilla resuelta por setup-tasks.

## Formato, alcance y reglas

Formato obligatorio: **- [ ] Tnnn [P?] [USn?] Descripción con rutas exactas**.
Las rutas de código/documentación son relativas a FrontAdmin/. IDs locales de 002; referencias
a la base externa llevan prefijo **001:Tnnn**, como [tasks de 001](../001-acceso-panel/tasks.md).

[P] permite trabajo en archivos distintos una vez cumplidas sus dependencias. No permite editar
simultáneamente adapters.ts, DashboardPage.tsx, availability.ts o los mismos tests/handlers.
Solo las fases de historias llevan [USn]; setup, fundamento y cierre no llevan etiqueta.

La entrega parcial incluye M1/M2/M4 operativas y M3/M5 no disponibles. **CONDICIONADA** significa
ampliación futura: no ejecutar ni marcar completa hasta verificar su gate. T043–T051 y T061–T069
no bloquean el cierre parcial. No hay tareas para corregir SQL, CORS, Redis o ETL: esas evidencias
las entregan APIAdmin/QA. No se inventan reglas de C-M5 ni se reabre Q1–Q5. Q6 no bloquea M2.

Se incluyen pruebas porque spec/constitution requieren aceptación y comprobación de integración,
y plan/quickstart definen casos verificables. Heredar Vitest/RTL/user-event/MSW/vitest-axe de 001.
Escribir primero los casos indicados, comprobar que detectan comportamiento ausente y validarlos
después de implementar; no añadir frameworks ni pruebas que solo copien la implementación.
Fixtures simuladas identificadas como tales; nunca fallback de runtime ni sustituto de API real.

## Phase 1: Setup y preparación compartida

**Propósito**: comprobar 001 y preparar el trabajo propio de 002 sin duplicar autenticación.

- [x] T001 Auditar package.json, lockfile, src/api/client.ts, src/session/SessionProvider.tsx, src/routes/RequireSession.tsx, src/components/layout/AppLayout.tsx y src/styles/tokens.css de la entrega 001; registrar disponibilidad/bloqueos en specs/002-analiticas-actividad/quickstart.md. Referenciar 001:T001–T017, T031–T036, T039, T042–T043 y T046–T047, sin confundir tareas escritas con implementación terminada.
- [x] T002 Tras entregar la sesión/cliente de 001 (001:T010, T016, T019), **verificar** que src/api/client.ts y src/session/SessionProvider.tsx exponen la interfaz de 001 data-model §6 y contracts/session-integration.md: snapshot authenticated con generation/adminId/timezone/expiresAt/rol/sessionAbortSignal y requestProtected(path,{query?,signal,expectedGeneration}): Promise<unknown>. 002 solo la consume: no reimplementa sesión, token store, cliente ni manejo de 401. Si falta algo, registrar el desvío y resolverlo en las tareas de 001, no en archivos de 002.
- [x] T003 Extender tests/msw/analytics-handlers.ts y tests/setup.ts sobre el harness de 001, conservando login/perfil y preparando fixtures analíticas explícitamente simuladas, delay/error y contadores por endpoint. Requiere tooling y 001:T018; no instalar otro framework.
- [x] T004 Registrar responsables/estado de 001, P1 target FastApi, P2, P7, C-M5 y Q6 en specs/002-analiticas-actividad/quickstart.md y specs/002-analiticas-actividad/contracts/analytics-api.md; separar evidencia simulada/real/manual y revisiones de backend/contrato. P1/001 condicionan integración; P2/P7/C-M5 solo las habilitaciones futuras.

**Checkpoint**: contratos y tooling identificados. Con tooling disponible, el fundamento puede
probarse con mocks aunque G-001 siga pendiente. T002 es gate de integración privada, no de pruebas
puras. No crear Vite/login/token store/guards que ya pertenecen a 001.

## Phase 2: Fundamento del dashboard

**Propósito**: tipos, aislamiento, consultas y presentación común antes de las historias.
La integración privada exige T002; el fundamento aislado puede usar un cliente de prueba.

- [x] T005 Definir src/analytics/types.ts según data-model.md §§2–5: MetricId M1–M5, SessionScope, filtros/payloads discriminados, SuccessSnapshot y BlockView con idle/invalidFilter/pendingFilter. Copiar restricciones “creada solo desde una selección validada” para QueryKey, “monotónico dentro del bloque y de este scope” para requestId y “epoch ms al recibir y validar respuesta vigente” para consultedAt; Promises/AbortControllers fuera del reducer.
- [x] T006 [P] Escribir tests/unit/analytics-state.test.ts para identidad scope/key/requestId, value/noData/empty, invalidFilter/pendingFilter con resultado anterior rotulado, stale solo network misma key y limpieza de sesión. Prepara T009; depende de T005.
- [x] T007 [P] Crear src/analytics/availability.ts: M1/M2/M4 true, M3/M5 false y revisión de habilitación null. Deshabilitada no consulta/carga/reintenta/actualiza ni reutiliza éxito anterior; registro de revisión/evidencia explícito, sin versiones ficticias. Depende de T005.
- [x] T008 [P] Crear src/analytics/query-keys.ts desde QuerySelection validada, claves exactas de data-model.md §2 y scope “generation + adminId + timezone”, sin token/almacén global. Total omite period_key; M5 hereda zona mediante scope. Depende de T005.
- [x] T009 Implementar src/analytics/reducer.ts con eventos de data-model.md §6, último éxito por key, guards previos a cualquier escritura y borrado total por SESSION_CLEARED. Resultado conservado solo misma clave ante red; invalidación nunca deja loading sin activeRequest. Pasar T006; depende de T005/T008.
- [x] T010 Escribir tests/integration/analytics-queries.test.tsx con cliente controlado: ensureLoaded idempotente, inFlight compartido/registrado síncronamente, A→B→A, errores tardíos y finally que no elimina requestId posterior. El descarte debe funcionar aunque el transporte responda tras abortar; prepara T011.
- [x] T011 Implementar src/analytics/queries.ts sobre cliente protegido de 001 e interfaz inyectable de prueba: registro inFlight separado, un request vigente por bloque, cancelación y guards scope/key/requestId también en errores; finally solo elimina su entrada vigente. Consultar exige métrica habilitada y adaptador registrado; no consultar módulos aún ausentes durante incrementos. Pasar T010; depende de T007–T010. Sin polling/TTL frontend/retry automático/refetch por foco.
- [x] T012 Crear src/analytics/AnalyticsProvider.tsx con Context/reducer/coordinador por sesión; consumir snapshot/sessionAbortSignal, limpiar antes de renderizar otro scope y al perder autenticación. Suscripción/ensureLoaded de tarjeta sin abortar por desuscripción/StrictMode; no leer tokens/storage. Depende de T009/T011; integración real exige T002.
- [x] T013 [P] Implementar src/analytics/formatters.ts y tests/unit/analytics-formatters.test.ts: es-AR, enteros/promedios con hasta un decimal, meses desde componentes y “Última consulta: DD/MM/AAAA HH:MM” exacta vía formatToParts. No recalcular datos ni convertir fechas del teléfono; depende de T005.
- [x] T014 [P] Crear src/components/analytics/BlockState.tsx para carga/valor/sin datos/vacío/error/stale/no disponible y formularios inválido/pendiente; textos españoles, anuncios accesibles, sin cifras provisionales/jerga y solo acciones válidas. Depende de T005 y taxonomía de errores de 001.
- [x] T015 Crear src/components/analytics/MetricBlock.tsx y MetricBlock.module.css con región/título/ayuda/unidad, slots de filtro/contenido/estado y acciones recibidas, min-width: 0 y tokens de 001. Ningún fetch ni autenticación propios; depende de T014.
- [x] T016 [P] Crear src/components/analytics/MetricValue.tsx: indicador validado, etiqueta/unidad y formatters.ts; distinguir null/error de 0, sin porcentajes/tendencias. Depende de T005/T013.
- [x] T017 Crear src/pages/DashboardPage.tsx y DashboardPage.module.css; modificar src/app/router.tsx para sustituir HomePage en / dentro de RequireSession/AppLayout, sección “Actividad y uso”, Admin/SUPERADMIN y AnalyticsProvider. Sin render/request antes de authenticated; depende de T002/T012/T015.
- [x] T018 Preparar validadores comunes en src/analytics/adapters.ts y tests/unit/analytics-adapters.test.ts para entrada unknown, números/arrays y error invalidResponse; aplicar “No se acepta coerción de strings, null ni campos faltantes a cero”, sin casts que oculten inválidos. Depende de T005; las historias registran sus adaptadores.

**Checkpoint**: fundamento verificable. Registrar el adaptador de una métrica antes de consultarla.
Pruebas aisladas posibles; composición privada de historias exige T002/T017.

## Phase 3: US1 — Ver cuántos usuarios hay (P1)

**Objetivo**: M1 operativo como primer incremento, con cero válido y error aislado.
**Prueba independiente**: total 5/0/inválido, mensaje y reintento; API real con fixture tras 001/P1.

- [x] T019 [US1] Ampliar tests/unit/analytics-adapters.test.ts para M1: 5/0 válidos; ausente/null/string/boolean/fracción/negativo/no finito/rango inseguro inválidos, 4.0 válido frente a 4.5 inválido. Preparar también US1.1–4 de T022 en tests/integration/dashboard.test.tsx antes de T020/T021. FR-011/FR-012/FR-038; SC-005.
- [x] T020 [US1] Añadir M1 a src/analytics/adapters.ts con “total_users presente, number, entero seguro ≥ 0” y Number.isSafeInteger; normalizar totalUsers sin recálculo. Registrar GET /api/admin/analytics/users/total sin parámetros en src/analytics/queries.ts. Pasar T019.
- [x] T021 [US1] Incorporar M1 en src/pages/DashboardPage.tsx mediante MetricBlock/MetricValue: “Usuarios registrados”, unidad usuarios, 0 con “Todavía no hay usuarios registrados”, inválido con error/Reintentar; ningún filtro M1. Depende de T020; FR-011/FR-012/FR-043/FR-044.
- [x] T022 [US1] Ejecutar los casos preparados en T019 de tests/integration/dashboard.test.tsx para US1.1–4: 5/0/inválido/fallo aislado, petición sin filtros y otro bloque simulado que sigue respondiendo. Validar T021; SC-001/SC-002/SC-005.

**Checkpoint**: US1 sirve como incremento, pero SC-001 requiere también M2/M4 y estados generales.

## Phase 4: US2 — Usuarios activos por período (P1)

**Objetivo**: indicador M2 con filtro local y correspondencia de período/respuesta.
**Prueba independiente**: total/día/semana/mes, claves/rótulos, calendario/futuro/ISO y cambios.
Q6 conserva la definición provisional; total de activos no equivale a total de registrados.

- [x] T023 [US2] Crear tests/unit/analytics-filters.test.ts: fechas reales, febrero bisiesto, semana ISO existente, 2027-01-01→2026-53, futuro según navegador y período actual permitido. Controles de calendario, sin texto libre ni dependencia de input type=week. Preparar casos de flujo T029 en tests/integration/dashboard.test.tsx y tests/integration/analytics-queries.test.tsx antes de T024/T026–T028. FR-013/FR-014/FR-017; SC-004.
- [x] T024 [US2] Implementar M2 en src/analytics/filters.ts y query-keys.ts: day YYYY-MM-DD, week año ISO + semana ISO con dos dígitos sin W (2026-40; IYYY-IW es el patrón SQL de la API), month YYYY-MM, total inicial y selectores actuales. Misma semana conserva request; inválido cancela; restaurar válida vuelve a consultar aunque misma key. Pasar T023; FR-006–FR-010/FR-013–FR-018.
- [x] T025 [US2] Ampliar tests/unit/analytics-adapters.test.ts para total sin eco y otros períodos con period/period_key exactos; rechazar conteos inválidos y metadatos de otra selección. FR-019/FR-038; SC-005.
- [x] T026 [US2] Añadir M2 en src/analytics/adapters.ts: “active_users entero seguro ≥ 0; para períodos distintos de total, period y period_key coinciden con la solicitud”. Normalizar filter desde request; registrar /users/active en queries.ts con period obligatorio y total sin period_key. Pasar T025.
- [x] T027 [P] [US2] Crear src/components/analytics/ActivePeriodFilter.tsx y su CSS Module: total/día/semana/mes rotulados, semana desde fecha, autoaplicación completa válida, errores asociados y resultado anterior con rótulo si draft inválido. Selector operable durante consulta; depende de T024.
- [x] T028 [US2] Integrar M2 en src/pages/DashboardPage.tsx y AnalyticsProvider.tsx: filtro local, período escrito, “Usuarios con actividad registrada por la app en el período”, día del teléfono y aviso de período actual. Solo indicador, sin serie ni redefinir activo; depende de T026/T027. FR-015/FR-016/FR-020.
- [x] T029 [US2] Ejecutar casos preparados en T023/T025 de tests/integration/dashboard.test.tsx y tests/integration/analytics-queries.test.tsx: claves/rótulos/cero, inválido conserva etiqueta anterior, dos días de misma semana mantienen petición/requestId/hora y válido→inválido→misma key válida reemplaza cancelada. Depende de T028; US2.1–8; SC-003/SC-004/SC-006.

## Phase 5: US6 — Estados, errores, reintento y actualización (P1)

**Objetivo**: acciones/estados observables apoyados en el fundamento ya creado.
**Prueba independiente**: delays/fallos por bloque, retry local, Actualizar, red/401/403 y sesión.
No se reimplementa el coordinador de Phase 2.

- [x] T030 [US6] Crear tests/integration/analytics-session.test.tsx con MSW y contrato de 001: 401 concurrentes cierran una vez, expiración/logout/cambio de admin borran antes del nuevo render; éxito tardío no restaura y 401 anterior no cierra nuevo login. Preparar recarga con credencial restaurada y ninguna analítica recuperada; 403/red conservan sesión. Preparar además fallos/acciones multibloque T037 en tests/integration/dashboard.test.tsx antes de T032–T036. FR-001/FR-004/FR-040/FR-042; SC-009/SC-010.
- [x] T031 [US6] Completar tests/integration/analytics-queries.test.tsx: 20 cambios desordenados, errores tardíos, A→B→A/finally, StrictMode resuscrito con un request, doble Retry/Actualizar compartido y nueva consulta al terminar. No depender solo del aborto. Preparar los casos de memoria/timestamps T038 en tests/unit/analytics-state.test.ts antes de ajustar acciones. FR-008/FR-039; SC-002/SC-003.
- [x] T032 [US6] Completar src/components/analytics/BlockState.tsx con Reintentar local y mensajes diferenciados network/5xx/invalidResponse/403/422 string o lista. Stale solo éxito misma key; no disponible sin acción; errores sin cero ni fallback ajeno. FR-037/FR-038/FR-039/FR-049.
- [x] T033 [P] [US6] Crear src/components/analytics/QueryTimestamp.tsx y su CSS Module: fecha/hora exacta de último éxito validado, también null/vacío; error/aborto/memoria conservan hora. Usar formatters.ts, depende de T013. FR-041.
- [x] T034 [P] [US6] Crear src/components/analytics/DataFreshnessNotice.tsx: “Los datos se sincronizan desde la app cada 12 horas”, tokens de 001, sin inferir última sincronización ni mencionar TTL/caché. FR-041/FR-049.
- [x] T035 [US6] Completar acciones en src/analytics/AnalyticsProvider.tsx y queries.ts: Reintentar solo su bloque; Actualizar valida controles, inicia habilitados con adaptador registrado en paralelo, comparte inFlight, omite inválidos/bloqueados y publica cada respuesta sin barrera global. En este incremento solo M1/M2 están registradas; tras T053 se exige también M4 sin omisiones en la entrega final. Sin ETL/polling/retry automático; pasar T031. FR-003/FR-039.
- [x] T036 [US6] Integrar Actualizar/carga parcial/Reintentar/QueryTimestamp/DataFreshnessNotice en src/pages/DashboardPage.tsx y MetricBlock.tsx, filtros/horas por bloque y controles accesibles; no prometer frescura nueva. Depende de T032–T035; US6.1–3/8.
- [x] T037 [US6] Ejecutar escenarios preparados en T030 de tests/integration/dashboard.test.tsx para carga paralela/fallo aislado/retry local/Actualizar/403/422 texto-lista; contar requests M1/M2 registradas en este incremento, sin consultar M4 aún sin adaptador y probar que no consulta bloqueados/invalidFilter ni espera al más lento. Repetir con las tres operativas en T057. FR-003/FR-037–FR-039; SC-002/SC-011.
- [x] T038 [US6] Ejecutar casos preparados en T031/T006 de tests/unit/analytics-state.test.ts y tests/integration/analytics-queries.test.tsx: 0/null/vacío y hora solo por éxito vigente; network misma key conserva significado/hora, filtro nuevo no toma datos ajenos y 5xx/403/inválido muestra error. Null futuro se prueba aislado sin habilitar producción. FR-037/FR-040/FR-041; SC-005.
- [x] T039 [US6] Pasar T030 ajustando únicamente src/analytics/AnalyticsProvider.tsx y queries.ts para señal/scope/limpieza; ejecutar el caso de recarga preparado en tests/integration/analytics-session.test.tsx. Sin persistir analíticas en localStorage/sessionStorage/IndexedDB/URL ni duplicar autenticación. SC-009/SC-010.

## Phase 6: US3 — Registros por período (P2; bloqueada en parte)

**Objetivo actual**: M5 no disponible por P7/C-M5.
**Prueba independiente actual**: texto accesible, controles inoperables y cero llamadas en montaje,
filtro/Retry/Actualizar; ninguna barra/valor.
**Prueba futura**: cinco períodos/meses acordados y dos zonas con caché real caliente.

### Entrega parcial: ejecutar sin P7

- [x] T040 [US3] Ampliar tests/integration/dashboard.test.tsx para US3.1–2: M5 visible/no disponible, selector inoperable, sin valor/barra y cero requests de registration-period al montar/filtrar/reintentar/actualizar; no detectar cierre por JSON/OpenAPI. FR-036; SC-011.
- [x] T041 [US3] Incorporar M5 bloqueada en src/pages/DashboardPage.tsx y BlockState.tsx: “No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona horaria”, texto accesible y sin barras/valores/hora/controles activos. Availability false; pasar T040.
- [x] T042 [US3] Registrar P7/C-M5 en specs/002-analiticas-actividad/contracts/analytics-api.md y specs/002-analiticas-actividad/quickstart.md: all incluye hoy y rangos incluyen medianoche en código observado; negocio/C, APIAdmin y D/QA deben acordar límites/bucket UTC-local antes de habilitar. No decidir negocio ni corregir conteos en FrontAdmin.

### Ampliación futura: evidencia externa y gate G-M5

G-M5 exige P7 aplicada, C-M5 acordada y revisiones/evidencia. **Saltar T043–T051** en el recorrido
parcial; continuar con US4. DataTable de US4 es dependencia de la visualización futura.

- [ ] T043 [US3] CONDICIONADA E-M5 (corrección/acuerdo y evidencia externa disponibles): recibir/verificar evidencia externa y registrarla en specs/002-analiticas-actividad/contracts/analytics-api.md y specs/002-analiticas-actividad/quickstart.md: backendRevision, contractRevision, evidence, responsable/fecha; mismo período en dos zonas con resultados distintos/caché caliente A→B/B→A, all/hoy/medianoche y UTC-local cerrados. Esta tarea verifica y cierra G-M5; no depende de su propio resultado. Sin evidencia válida mantener T044–T051 bloqueadas; no corregir API/Redis.
- [ ] T044 [US3] CONDICIONADA G-M5: ampliar tests/unit/analytics-adapters.test.ts: “period coincide; arrays de igual longitud; meses calendario YYYY-MM; conteos enteros seguros ≥ 0”; vacío válido, eco/mes/duplicados/fracciones/desalineación inválidos y orden sin buckets inventados; preparar flujo T049 en tests/integration/dashboard.test.tsx antes de T045–T049.
- [ ] T045 [US3] CONDICIONADA G-M5: implementar M5 en src/analytics/adapters.ts con restricciones T044, ordenar pares validados por mes, sin completar meses/reconvertir zona/recalcular registros. Pasar T044.
- [ ] T046 [P] [US3] CONDICIONADA G-M5: crear src/components/analytics/RegistrationPeriodFilter.tsx y su CSS Module: last_week/last_month/last_3_months/last_year/all, default all, etiquetas 7/30/90/365 días, autoaplicación y sin fechas libres. Depende de T043/T045/filtros base.
- [ ] T047 [P] [US3] CONDICIONADA G-M5: crear src/components/analytics/MonthlyBarChart.tsx y su CSS Module sobre DataTable.tsx; columnas/etiquetas españolas cronológicas, cero sin longitud positiva y scroll local nombrado/operable por teclado, sin porcentajes/buckets agregados. Depende de T043/T045/T054.
- [ ] T048 [US3] CONDICIONADA G-M5: registrar /registration-period en src/analytics/queries.ts y filtros/keys en filters.ts/query-keys.ts; period actual y X-Client-Timezone de sesión de 001, nunca recalculada. Mantener gate producción false; depende de T045/T046.
- [ ] T049 [US3] CONDICIONADA G-M5: integrar filtro/MonthlyBarChart/DataTable en src/pages/DashboardPage.tsx, “Registros por mes de alta”, nota meses omitidos y UTC si aplica al contrato cerrado. Ejecutar flujo simulado explícito preparado en T044 en tests/integration/dashboard.test.tsx; Ampliar tests/integration/analytics-a11y.test.tsx al modo habilitado conservando casos gate false; no certificar P7 con mocks. Depende de T047/T048.
- [ ] T050 [US3] CONDICIONADA G-M5: habilitar M5 deliberadamente en src/analytics/availability.ts con revisión/evidencia T043 y flujo T049 verificado; registrar decisión/fecha en specs/002-analiticas-actividad/contracts/analytics-api.md. No habilitar M3 ni adivinar por payload. FR-036.
- [ ] T051 [US3] CONDICIONADA G-M5: ejecutar specs/002-analiticas-actividad/quickstart.md §6 contra FastApi corregida y registrar cinco períodos/reglas temporales, dos sesiones/zonas con caché caliente en ambos órdenes y coincidencia barras/tabla/headers. Repetir 320/768/1280 px, teclado/lector y scroll solo de región mensual sin scroll de página según US7/SC-007/SC-008. SC-013 requiere evidencia real, no mocks.

## Phase 7: US4 — Top 5 de apps (P2)

**Objetivo**: M4 operativo con barras horizontales y tabla equivalente.
**Prueba independiente**: 0/2/5 apps, etiquetas largas/repetidas, cero/decimales/inválidos,
parejas/orden/unidades y ausencia de filtros/porcentajes; API real tras 001/P1.

- [x] T052 [US4] Ampliar tests/unit/analytics-adapters.test.ts para M4: vacío/alineación, 2/5 apps, repetidas/sin dato, nombres/valores inválidos y más de cinco; conservar orden/parejas sin fusionar/rellenar. Preparar casos T057 en tests/integration/dashboard.test.tsx antes de T053–T056. FR-028–FR-031/FR-038.
- [x] T053 [US4] Añadir M4 en src/analytics/adapters.ts: “labels/values arrays de igual longitud; labels string; values number finito ≥ 0”, 0–5 nombres no vacíos y sourceIndex por posición; sin dato→No informado, sin porcentajes. Registrar /apps/top5 sin filtros en queries.ts; pasar T052.
- [x] T054 [P] [US4] Crear src/components/analytics/DataTable.tsx y DataTable.module.css: caption métrica/unidad/alcance, th/scope y pares visibles completos de la misma serie que las barras, etiquetas repetidas y lectura a 320 px. Depende de T053/T013.
- [x] T055 [P] [US4] Crear src/components/analytics/HorizontalBarChart.tsx y HorizontalBarChart.module.css: orden recibido, nombre/min visibles sin hover, escala desde cero, cero con longitud cero y máximo cero sin división; nombres envuelven y barras decorativas no duplican lectura. Depende de T053/T013; tabla se integra en T056.
- [x] T056 [US4] Integrar M4 en src/pages/DashboardPage.tsx con HorizontalBarChart/DataTable y subtítulo confirmado: promedio por día de uso sobre historial, excluidos días sin uso; sin filtros/porcentajes/mínimo de usuarios. Depende de T054/T055; FR-029/FR-031/FR-043–FR-046.
- [x] T057 [US4] Ejecutar casos preparados en T052 de tests/integration/dashboard.test.tsx para 0/2/5 apps, repetidas/largas/decimales/cero; gráfico/tabla iguales en valores/unidad/orden, sin apps ficticias ni vacío tratado como error; formato es-AR/alcance correcto. Repetir T037 con M1/M2/M4 registradas: Actualizar consulta las tres y M3/M5 siguen sin requests. US4.1–6; SC-001/SC-005/SC-006/SC-007.

## Phase 8: US5 — Pantalla por rango de edad (P2; bloqueada en parte)

**Objetivo actual**: M3 no disponible, con definición correcta, sin mostrar promedio app-día.
**Prueba independiente actual**: explicación accesible y cero valores/controles activos/requests.
**Prueba futura**: rango inclusivo, ponderación por usuario y resultado real 75/null/0.

### Entrega parcial: ejecutar sin P2

- [x] T058 [US5] Ampliar tests/integration/dashboard.test.tsx para US5.1–3: explicación/estado accesibles, ningún número de resultado ni request al montar/atajo/Retry/Actualizar; backend aparentemente corregido sin revisión no habilita. FR-023–FR-025; SC-011.
- [x] T059 [US5] Incorporar M3 bloqueada en src/pages/DashboardPage.tsx y BlockState.tsx: “No disponible por ahora: el cálculo del promedio está en revisión” y definición diaria con igual peso; sin valor/controles activos, availability false. No consultar, renombrar o aproximar fórmula actual; pasar T058. FR-021/FR-024/FR-027.
- [x] T060 [US5] Registrar condiciones/propietario P2 en specs/002-analiticas-actividad/contracts/analytics-api.md y specs/002-analiticas-actividad/quickstart.md: C–APIAdmin con D–QA, sumar apps usuario-día sin duplicar, promedio sobre días propios y entre usuarios con igual peso, historial completo; excluir ausentes/sin días. Mantener el ejemplo de 75 min y corrección externa pendiente.

### Ampliación futura: evidencia externa y gate G-M3

G-M3 exige P2 aplicada/verificada y contrato/revisión/evidencia. **T061–T069 se omiten** en la entrega
parcial; continuar con US7 sin exigir que se resuelva la fórmula del backend.

- [ ] T061 [US5] CONDICIONADA E-M3 (corrección y evidencia externa disponibles): recibir/verificar evidencia y registrarla en specs/002-analiticas-actividad/contracts/analytics-api.md y specs/002-analiticas-actividad/quickstart.md: revisiones, responsable/fecha, SQL/API real devuelve 75 en miss/hit para Ana/Bruno; edades inclusivas/suma/deduplicación, sin edad/días excluidos y null/0 distintos. Esta tarea verifica y cierra G-M3; no depende de su propio resultado. Sin evidencia válida bloquear T062–T069. Mocks no certifican P2; no editar SQL/ETL.
- [ ] T062 [US5] CONDICIONADA G-M3: ampliar tests/unit/analytics-adapters.test.ts y analytics-filters.test.ts con “age_range coincide con min_age-max_age; avg_minutes es number finito ≥ 0 o null” y “campos enteros 0–120 solo se vuelven operables al habilitarlo”; además minAge <= maxAge inclusivo. Rechazar eco errado/ausencia/string/negativo/vacío/decimal/rango invertido; preparar flujos T066 en tests/integration/analytics-queries.test.tsx y tests/integration/dashboard.test.tsx antes de T063–T067.
- [ ] T063 [US5] CONDICIONADA G-M3: añadir M3 en src/analytics/adapters.ts conforme T062, preservando null/noData frente a 0/value y filtro solicitado sin recálculo/denominador propio; pasar adaptación T062.
- [ ] T064 [US5] CONDICIONADA G-M3: añadir validación edad/draft en src/analytics/filters.ts y keys en query-keys.ts conforme T062; extremos incluidos, atajos 10–15/16–20 y default técnico 10–15, sin filtro temporal. Pasar casos de rango T062.
- [ ] T065 [US5] CONDICIONADA G-M3: crear src/components/analytics/AgeRangeFilter.tsx y su CSS Module: atajos aplican, custom espera Consultar, labels/errores; draft diferente cancela request y válido pendiente pasa a pendingFilter sin loading, con éxito anterior rotulado si existe. Depende de T064.
- [ ] T066 [US5] CONDICIONADA G-M3: ejecutar casos preparados en T062 de tests/integration/analytics-queries.test.tsx y tests/integration/dashboard.test.tsx: draft válido pendiente/cancelación, Consultar/Actualizar/Retry aplican rango actual, inválidos omitidos, restauración/carreras; no loading sin request ni filtro anterior como nuevo. Prepara T067.
- [ ] T067 [US5] CONDICIONADA G-M3: registrar /screen-time/age-range con min_age/max_age en src/analytics/queries.ts y acciones en AnalyticsProvider.tsx; integrar AgeRangeFilter/MetricValue en DashboardPage.tsx con rango aplicado/historial/unidad min por usuario por día y Sin datos. Ampliar tests/integration/analytics-a11y.test.tsx al modo habilitado conservando casos gate false. Gate producción false; depende de T063/T065 y pasar T066.
- [ ] T068 [US5] CONDICIONADA G-M3: habilitar M3 deliberadamente en src/analytics/availability.ts con evidencia/revisión T061 y flujo T067 verificado; registrar decisión en specs/002-analiticas-actividad/contracts/analytics-api.md. Sin habilitar M5 ni inferir fórmula desde JSON. FR-025.
- [ ] T069 [US5] CONDICIONADA G-M3: ejecutar specs/002-analiticas-actividad/quickstart.md §6 con API corregida/bloque habilitado; registrar 75 frente a valores incorrectos 83,3/71,4/62,5, rangos/extremos/usuarios sin días/null/0/caché. Repetir 320/768/1280 px, teclado/lector, campos/atajos/Consultar/errores/pendingFilter según US7/SC-008. SC-012 requiere API real, no mocks.

## Phase 9: US7 — Celular y teclado (P2)

**Objetivo**: entrega parcial legible/operable desde 320 px y gráficos con alternativa accesible.
**Prueba independiente**: teclado/lector, 320/768/1280 px sin scroll horizontal de página,
tabla equivalente, estados/nombres largos y foco. Aplicar criterios también a ampliaciones futuras.

- [x] T070 [US7] Crear tests/integration/analytics-a11y.test.tsx con RTL/user-event/vitest-axe: títulos/labels/tablas/estados de cinco bloques, controles actuales/foco/anuncios/errores asociados; M3/M5 inoperables y valores/unidades accesibles. No certificar layout con jsdom. FR-043–FR-049; SC-007/SC-008/SC-014.
- [x] T071 [US7] Ajustar src/pages/DashboardPage.module.css y CSS Modules de MetricBlock/ActivePeriodFilter/HorizontalBarChart/DataTable: tokens de 001 crema/azul/celeste, min-width: 0, apilado desde 320 px, nombres completos y foco visible; sin el mínimo de 330 px del prototipo ni scroll de página. FR-047.
- [x] T072 [US7] Completar teclado/semántica/anuncios en src/components/analytics/MetricBlock.tsx, BlockState.tsx, ActivePeriodFilter.tsx y DataTable.tsx: orden lógico, aria-describedby/invalid, mensajes propios españoles y texto equivalente, sin color/hover exclusivos. Pasar T070; FR-045/FR-048/FR-049.
- [ ] T073 [US7] Ejecutar revisión manual a 320/768/1280 px, teclado/lector, nombres largos/repetidos/cero, foco y coincidencia gráfico/tabla; registrar evidencia/correcciones en specs/002-analiticas-actividad/quickstart.md. Axe/jsdom no sustituyen navegador real; US7.1–4; SC-007/SC-008. Parcial 2026-10-16: Chrome real, tres anchos/capturas y teclado verificados con API simulada (quickstart §11); lector y revisión completa de contraste/estados pendientes.

## Phase 10: Polish y cierre parcial

**Propósito**: verificar la entrega actual sin exigir las ampliaciones bloqueadas.

- [x] T074 Actualizar README.md y docs/features.md con ejecución/configuración real, M1/M2/M4 operativas y M3/M5 no disponibles; alinear CORS target FastApi con evidencia, sin declarar correcciones pendientes. Conservar Q1–Q5/Q6 provisional y no añadir funcionalidades fuera de 002.
- [x] T075 Ejecutar en FrontAdmin/ los scripts package.json heredados: npm run build, npm run typecheck, npm run lint, npm test -- --run; registrar versiones/resultados y corregir fallos del frontend en specs/002-analiticas-actividad/quickstart.md. Sin otro framework ni resultados inventados.
- [ ] T076 Tras 001/P1, recorrer specs/002-analiticas-actividad/quickstart.md §5 contra FastApi/fixture de QA: ambos roles, M1/M2/M4 con datos/sin usuarios, filtros, red/retry/recarga/logout y M3/M5 sin requests. Registrar evidencia real distinta de MSW; no exigir 5/1/45 a datos no preparados. SC-001/SC-002/SC-004–SC-006/SC-009–SC-011.
- [x] T077 Auditar src/analytics/, src/pages/DashboardPage.tsx y src/components/analytics/ contra contratos; inspeccionar red/storage/logs y textos tras uso para ausencia de analíticas persistidas, requests bloqueados/datos ajenos y jerga APIAdmin/ETL/Redis/TTL/caché. Registrar en specs/002-analiticas-actividad/quickstart.md; sin recálculo/mocks de fallback. SC-006/SC-010/SC-011/SC-014.
- [ ] T078 Actualizar specs/002-analiticas-actividad/checklists/requirements.md y specs/002-analiticas-actividad/quickstart.md con cobertura/evidencia FR/US/SC y cierre parcial; P2/P7/C-M5/Q6 siguen según evidencia. SC-012/SC-013 condicionadas y tareas futuras pendientes; marcar tasks.md solo por ejecución real, no cerrar métricas con placeholders.

## Dependencias y orden de ejecución

### Gates externos

E-M3/E-M5 significan que los responsables externos ya ofrecen corrección/acuerdo y evidencia.
T061/T043 las verifican y registran para cerrar G-M3/G-M5. Esas comprobaciones no esperan a su
propio resultado; solo las tareas posteriores exigen el gate cerrado. Permanecen futuras.

| Gate | Responsable/evidencia | Bloquea |
|---|---|---|
| G-TOOLING | Setup/scripts/TS/tests de 001, C–FrontAdmin; las herramientas de prueba de 001 se instalaron por autorización expresa del solicitante (excepción registrada al Principio VIII, no validación del área C) | Ejecutar código/build/tests; no redactar tareas |
| G-001 | Sesión/cliente/snapshot/guards/layout de 001 y T002 | Ruta privada T017 e integración, no pruebas aisladas |
| G-P1 | C–APIAdmin/D–QA: CORS FastApi, preflight y GET desde navegador | T076/integración entre orígenes, no MSW |
| G-M3 | C–APIAdmin/D–QA: P2/contrato/evidencia en T061 | Ampliación M3, no entrega parcial |
| G-M5 | Negocio/C–APIAdmin/D–QA: P7/C-M5/contrato/evidencia T043 | Ampliación M5, no entrega parcial |
| Q6 | A–Android/C/D: evento de activity/{fecha} | Texto más específico, no M2 provisional |

Recorrido principal: Setup -> fundamento -> historias P1 (US1, US2, US6) -> historias P2
(US3 actual, US4, US5 actual, US7) -> cierre parcial. Los IDs futuros conservan trazabilidad,
pero **se saltan** mientras sus gates no estén cerrados.

~~~mermaid
flowchart TD
  Tooling["Tooling 001"] --> Prep["T001/T003/T004: preparación independiente"]
  Prep --> Pure["T005-T016 y T018: fundamento"]
  Base["Sesión/cliente/layout 001"] --> Bridge["T002: verificar contrato de integración"]
  Bridge --> Route["G-001 y T017: ruta privada"]
  Pure --> Route
  Route --> First["US1 -> US2 -> US6"]
  First --> Partial["US3 actual -> US4 -> US5 actual -> US7"]
  Partial --> Close["T074-T078: cierre parcial"]
  Cors["G-P1"] --> Close
  Partial --> Future5["US3 futura T044-T051"]
  Evidence5["E-M5: P7/C-M5 y evidencia externa"] --> Verify5["T043: verificar y cerrar G-M5"]
  Verify5 --> Future5
  Partial --> Future3["US5 futura T062-T069"]
  Evidence3["E-M3: P2 y evidencia externa"] --> Verify3["T061: verificar y cerrar G-M3"]
  Verify3 --> Future3
~~~

### Dependencias entre tareas y archivos compartidos

| Trabajo | Orden/dependencias |
|---|---|
| Tipos/keys/disponibilidad/reducer | T005 -> T006/T007/T008; T009 tras T006/T008 |
| Coordinador/provider | T010 -> T011 -> T012; tarjetas sin otro fetch |
| UI común | T013 -> T016/T033; T014 -> T015; T017 tras G-001/T012/T015 |
| Adaptadores | T018 -> T019/T020 -> T025/T026 -> T052/T053; futuras T044/T045 y T062/T063 seriales sobre adapters.ts y tests |
| Filtros/selección M2 | T023 -> T024 -> T027; T028 espera adaptación/filtro; T029 verifica integración |
| Acciones US6 | T030/T031 preparan contrato; T032/T033/T034/T035 -> T036 -> T037/T038/T039 |
| M4 tabla/barras | T053 -> T054/T055 en paralelo -> T056 -> T057 |
| M5 futura | T043 -> T044 -> T045; T046/T047 tras gate/adaptación/T054; T048/T049 -> T050 -> T051 |
| M3 futura | T061 -> T062 -> T063/T064 -> T065; T066 prepara T067 -> T068 -> T069 |
| Cierre parcial | Historias actuales + T070–T073; T075/T076/T077 antes de T078, sin depender de futuras |

Las ampliaciones de DashboardPage.tsx, AnalyticsProvider.tsx, queries.ts, availability.ts,
adapters.ts y dashboard.test.tsx son seriales. T047 requiere DataTable de US4; solo afecta a
M5 futura. Si ambos gates cierran juntos, integrar una ampliación y después la otra.
No ejecutar T050/T068 durante la entrega parcial.

### Ejemplos de paralelismo por historia

| Historia | Trabajo independiente con requisitos satisfechos |
|---|---|
| US1 | T019–T022 seriales; puede prepararse T023 de US2 en otro archivo mientras termina US1 |
| US2 | T027 tras T024 puede avanzar mientras T025/T026 completan adaptación; T028 espera ambos |
| US6 | T033 y T034 en archivos/componentes distintos; T036 espera ambos y T035 |
| US3 | Actual T040–T042 serial; futura T046/T047 paralelas tras gate/adaptación/tabla |
| US4 | T054 y T055 paralelas tras T053 |
| US5 | Actual T058–T060 serial; futura T063/T064 pueden separarse tras T062 por propiedad adapters frente a filters/keys |
| US7 | T070 en tests mientras T071 revisa CSS; T072 después y T073 en navegador real |

No paralelizar tareas que comparten path, aunque sus historias sean independientes. Los ejemplos
sin [P] requieren coordinar propiedad y cumplir dependencias; la marca nunca elimina un gate.

## Estrategia de implementación

1. Tooling de 001 y fundamento puro, luego G-001/ruta; no repetir login/sesión/perfil/guards.
2. US1 como primer incremento verificable; no equivale a cierre v1 parcial de SC-001.
3. Completar US2/US6, placeholders actuales US3/US5, US4 y mínimos/revisión de US7.
4. **MVP entregable**: M1/M2/M4 + US6/US7 + M3/M5 no disponibles. Ejecutar cierre T074–T078
   con API real tras 001/P1. SC-012/SC-013 siguen pendientes; esta lista no autoriza despliegue.
5. Retomar solo la ampliación cuyo gate cierre, con evidencia real antes de dar por satisfechos
   los criterios condicionados. No usar los mocks para cerrar P2/P7.

## Trazabilidad y prueba independiente por historia

| Historia | Actual | Condicionada | Requisitos/criterios principales |
|---|---|---|---|
| US1 | T019–T022 | — | FR-011–FR-012; SC-001/SC-005; 5/0/inválido/fallo |
| US2 | T023–T029 | — | FR-006–FR-010/FR-013–FR-020; SC-003/SC-004/SC-006; claves/ISO/cambios |
| US6 | T030–T039 | — | FR-003–FR-005/FR-037–FR-042; SC-002/SC-003/SC-005/SC-009/SC-010; acciones/red/sesión |
| US3 | T040–T042 | T043–T051 | FR-032–FR-036; SC-006/SC-011 actual, SC-013 futuro |
| US4 | T052–T057 | — | FR-028–FR-031/FR-043–FR-046; SC-001/SC-005–SC-007; top/tabla |
| US5 | T058–T060 | T061–T069 | FR-021–FR-027; SC-006/SC-011 actual, SC-012 futuro |
| US7 | T070–T073 | — | FR-043–FR-049; SC-007/SC-008/SC-014; teclado/320/tabla |
| Compartidas | T001–T018/T074–T078 | — | FR-001–FR-005/FR-038/FR-046; setup/gates/formatos/cierre |

Cada verificación requiere evidencia registrada. El consumidor recibe la prueba externa de
SQL/Redis y valida integración; no ejecuta esas correcciones. Las casillas futuras no se completan
por mostrar No disponible ni por existir este documento.

## Estado de implementación — 2026-10-16

Implementadas y verificadas por fases **57 de 78 tareas**. Evidencia y cobertura en
`quickstart.md` §§8–10: build, typecheck y lint sin errores; 22 archivos y 232 pruebas
aprobadas con la API simulada. No se cambió backend/ETL ni se habilitaron M3/M5.

Quedan **21 pendientes**: 18 ampliaciones condicionadas (T043–T051 y T061–T069),
T073 (navegador/lector), T076 (FastApi real/P1/fixture QA) y T078 (cierre del checklist de
calidad bajo revisión; la evidencia de implementación está registrada sin modificarlo,
conforme a la skill speckit-implement). Las tareas pendientes no se dan por completas
con mocks ni placeholders.

**Resumen**: 78 tareas: 60 del recorrido parcial y 18 futuras condicionadas, con 13 marcadas [P].
Compartidas: 23; US1: 4; US2: 7; US3: 12 (3 actuales + 9 futuras); US4: 6;
US5: 12 (3 actuales + 9 futuras); US6: 10; US7: 4.

