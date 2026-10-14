# Cambios compartidos requeridos

**Feature**: `004-analiticas-demografia`. Ninguno se aplica en este paso: se registran para el módulo propietario. 001, 002 y 003 están solo diseñados (no hay código de la SPA),
así que son cambios de diseño a incorporar en su módulo o a resolver al implementarlo. 004 no edita sus documentos.

## Capacidades reutilizadas sin cambios

| Capacidad (diseñada) | Origen | Uso en 004 |
|---|---|---|
| `AuthenticatedSessionSnapshot` (`generation`, `adminId`, `timezone`, `rol`, `sessionAbortSignal`) | 001 data-model §6 | scope de memoria y cancelación |
| `requestProtected(path, { query, signal, expectedGeneration })`, `query: Record<string, string \| number>` | 001 | todas las consultas; `country` viaja como `query` |
| `ApiError.kind` (`network`, `unauthorized`, `forbidden`, `notFound`, `validation`, `server`, `invalidResponse`, `aborted`) | 001 data-model §4 | mapeo a estados de bloque |
| Rutas protegidas y roles; layout y navegación | 001 | sin cambios |
| `AnalyticsProvider`, reducer, `ensureLoaded`, `inFlight`, `QueryTimestamp`, `DataFreshnessNotice`, `MetricBlock`, `MetricValue`, `BlockState` | 002 | contenedor, estados y frescura |
| Recursos con suscriptores, registro de secciones, "Actualizar" multi-sección, `availability` con `reviewRef` | 003 S2–S4 | disponibilidad y composición |

No se requiere ningún cambio en 001 (verificar en quickstart B que el cliente codifica `country` sin alterarlo).

## Cambios mínimos (propietario → cambio)

| Id | Propietario | Qué cambia | Por qué lo necesita 004 |
|---|---|---|---|
| SD-1 | 002 / 003 | Generalizar `MetricId`/`TcMetricId` a un `BlockId` que admita `DD1`–`DD4` y sus resultados y estados | bloques nuevos sin cast |
| SD-2 | 003 (S3) | `GateId` admite `P5` y `P10`; `pendingKind` admite `origin-data` y `backend-cache`; el registro admite una entrada que gobierne **dos recursos** (DD3) | disponibilidad de DD3 y DD4 |
| SD-3 | 003 (S5) / 002 | `readAverage` admite rango `[min, max]` con `allowNumericString`; `readCount` y `readPercentage` (finito en [0, 100]) | adaptación de edad y distribuciones |
| SD-4 | 002 | `HorizontalBarChart` y `DataTable` admiten texto secundario por fila (porcentaje) y clave de fila por posición (etiquetas repetidas) | barras con cantidad y %; filas repetidas |
| SD-5 | 002 / 003 (S6) | Filtro de selección **abierta** cuyo conjunto de opciones se deriva de una respuesta (no enumeración cerrada); sin borrador; la selección vigente se conserva aunque no figure | selector de país |
| SD-6 | 003 (S2) | Slots por filtro: la clave canónica incorpora `encodeURIComponent` del valor libre; cambiar de selección aborta la solicitud del slot y descarta respuestas de otra key sin alimentar la memoria | país seleccionado |
| SD-7 | 002 | `formatPercent` (hasta 2 decimales, `es-AR`) y `formatPercentWithCount(count, pct, rule)` con las reglas `twoDecimals`/`roundingCause`/`unconfirmed` | porcentajes redondeados a cero |
| SD-8 | 002 | La limpieza de sesión incluye `filters.country` | spec FR-018, SC-008 |

Si 002 o 003 se implementan antes sin estos puntos, se incorporan en su módulo; 004 no los reimplementa.

## Dependencias en APIAdmin, ETL, Firestore y App (solo se registran)

| Id | Cambio mínimo y responsable | Estado observado (2026-10-14, por lectura) | Condiciona |
|---|---|---|---|
| P5 | Campo de **marca** en origen, ETL, tabla y API; conteo por usuario (App/Firebase, ETL, APIAdmin) | sin cambio; `device = model or platform` | DD4 (bloquea) |
| P10 | Separar claves global/filtrada de `/country`; país identificado de forma exacta; tratar `?country=` vacío (APIAdmin) | sin cambio (`country.lower()` y `country:global`) | DD3 (bloquea) |
| P11 | Conservar al usuario con edad inválida como `NULL` si el resto valida (ETL) | sin cambio (`_safe_validate` descarta) | población (no bloquea) |
| E5 | Vocabulario de género y separación de "otra respuesta" (App/APIAdmin) | sin evidencia | DD2 (no bloquea) |
| E6 | Documentar el redondeo del `%` de A14 (APIAdmin) | `ROUND(…, 2)` en código, sin contrato | regla de "Menos de 0,01 %" de DD3 |
| P1 | CORS en `FastApi` con el origen del panel (APIAdmin) | middleware condicional, sin origen configurado | integración en navegador |
| P9 | `response_model` de `/age/average` (APIAdmin) | sin cambio | no bloquea |
| Contrato compartido | Actualizar §5, §9, §13 y §15 al cerrar cada gate | §9.1, §9.2, P10 y P11 alineados el 2026-10-14 | — |
