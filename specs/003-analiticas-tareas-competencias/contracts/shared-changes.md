# Cambios compartidos requeridos

**Feature**: `003-analiticas-tareas-competencias`. Ninguno se aplica en este paso: se registran para el módulo propietario. 001 y 002 están solo diseñados (no hay
código de la SPA), así que son cambios de diseño a incorporar en 002 o a resolver al implementarlo, no ediciones de código.

## Capacidades de 001 reutilizadas sin cambios

| Capacidad (diseñada en 001) | Uso en 003 |
|---|---|
| `AuthenticatedSessionSnapshot` (`generation`, `adminId`, `timezone`, `rol`, `sessionAbortSignal`) | scope de memoria y cancelación |
| `requestProtected(path, { query, signal, expectedGeneration })` | todas las consultas; `query` `{ status }` ya tipable |
| `ApiError.kind` (`network`, `unauthorized`, `forbidden`, `notFound`, `validation`, `server`, `invalidResponse`, `aborted`) | mapeo a estados de bloque |
| Rutas protegidas y roles | sin cambios: ruta `/`, Admin y SUPERADMIN |

No se requiere ningún cambio en 001 para 003.

## Cambios mínimos en 002

| Id | Qué cambia | Por qué lo necesita 003 |
|---|---|---|
| S1 | `MetricId` y las uniones de selección/payload/estado se amplían a `TcMetricId` (o se generaliza a `BlockId`) | seis bloques nuevos sin cast |
| S2 | El coordinador admite **recursos compartidos**: la unidad en vuelo es `scope + resourceKey` con suscriptores por bloque; una proyección por bloque habilitado; error HTTP compartido, error de campo individual | `challenges-summary` (TC4–TC6) y evitar solicitudes idénticas (hoy "una consulta vigente por bloque") |
| S3 | `availability.ts` admite métricas deshabilitadas con `gates` (`P3`, `P4`, `E2`, `E3`, `E4`) y la unión discriminada `enabled: true` + `reviewRef`; `unavailable.reason` hoy es `"P2" \| "P7"` | texto y estado de TC1/TC2/TC4–TC6 |
| S4 | `DashboardPage` acepta secciones registradas; "Actualizar" itera los bloques habilitados de todas las secciones y no toca los `disabled` | integrar la sección sin duplicar "Actualizar" |
| S5 | Utilidades de adaptación: parámetro `allowNumericString` por campo; `formatAverage(maxFractionDigits)` y regla "Menos de 0,01"; concordancia de unidad singular/plural | promedios con hasta 2 decimales, normalización admitida por contrato solo en promedios |
| S6 | Filtros de enumeración cerrada sin borrador/"Consultar" (la selección es siempre válida) | selectores de TC2 y TC3 |
| S7 | Limpieza de sesión incluye resultados y consultas de la sección (ya implícito en 002 si el estado es único) | FR-035, SC-013 |

**Precisión propuesta a la spec (FR-034)**: con recurso compartido, "Reintentar" de un bloque repite el recurso una vez y su respuesta válida alimenta a los bloques habilitados que lo
comparten. Pendiente de confirmación (PA-3 en `plan.md`).

## Dependencias en APIAdmin, ETL, Firestore y App (solo se registran)

| Id | Cambio mínimo y responsable | Estado observado |
|---|---|---|
| P1 | Configurar y verificar `CORS_ALLOW_ORIGINS` con el origen del panel; probar preflight real (APIAdmin) | middleware condicional en código local, sin verificar |
| P3 | Revisar y verificar el divisor D2 con el ejemplo de tareas y caché frío/caliente (APIAdmin) | cambio local sin tests ejecutados; contrato y spec sin actualizar |
| P4 | Modelo de competencia, participación y finalización; conteo de instancias distintas (APIAdmin + ETL) | sin cambio |
| E2, E3, E4 | Reglas e identidad acordadas (App/API/Firebase) | sin evidencia |
| P9 | `response_model` de `by-status` (APIAdmin) | no bloquea |
| E1 | Lista cerrada de estados de tarea (App) | no bloquea; rótulos con respaldo "tal como llega" |
| Contrato compartido | Actualizar §6/§7/§8/§13 de `docs/contrato-apiadmin.md` al cerrar cada gate | pendiente |
