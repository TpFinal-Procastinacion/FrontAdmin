# Contrato consumidor: tareas y competencias

**Feature**: `003-analiticas-tareas-competencias`. **Fecha de revisión**: 2026-10-13. **Estado**: diseño; ni implementado ni validado en ejecución.

Fija el consumo de TC1–TC6, las condiciones de habilitación y la evidencia requerida. No modifica APIAdmin, ETL, spec ni contrato compartido.

## Fuentes y autoridad

- Spec `../spec.md` (FR-001 a FR-042, decisiones de clarificación). Contrato compartido `../../../docs/contrato-apiadmin.md` (§9.1, §10, §13).
- Código de referencia (`APIAdmin/FastApi/service/app/`): `routers/analytics_router.py`, `dto/analytics_dto.py` (`TasksSummaryDTO`, `ChallengesSummaryDTO`),
  `services/analytics_service.py`, `repositories/analytics_repository.py`, `main.py`, `config.py`. `APIAdmin/Api` no es referencia.
- Ante discrepancia entre código y contrato prevalece el código observado, y se registra; ninguna afirmación sobre integración se da por resuelta sin evidencia.

## Reglas comunes

- `GET` protegidos bajo `/api/admin/analytics`, mediante `requestProtected` de 001 (Bearer + `X-Client-Timezone` + `expectedGeneration`). Admin y SUPERADMIN por igual.
- La respuesta se recibe como `unknown`; el adapter valida **solo los campos de su bloque** (FR-022). Un campo adicional no cambia el significado.
- Un bloque `disabled` no emite solicitud (FR-017, FR-028). Habilitar es un commit con evidencia (ver "Condiciones de habilitación").
- Errores: 401 y vencimiento → política de 001. 403 → "No tenés permiso para esta acción" en el bloque. 422 (`detail` string o lista) y otros 4xx → error `client`.
  Red y 5xx → `network`/`server` (con dato viejo de la misma key si existe). Forma inesperada → `invalidResponse`.
- Valor crudo `status_filter` se compara con lo solicitado antes de usar datos de TC2 y TC3.

## Endpoints y contrato esperado

### TC1 y TC2: `GET /tasks/summary?status=<all|completed|not-completed>`

Respuesta (observada, `TasksSummaryDTO`): `{ avg_tasks_per_user: number|null, avg_completed_tasks_per_user: number|null, status_filter: "all"|"completed"|"not-completed" }`.

| Bloque | Solicitud | Campo | Validación | Salida |
|---|---|---|---|---|
| TC1 | `status=all` | `avg_tasks_per_user` | promedio (número `>= 0`, string numérica, o `null`) | `avgTasksPerUser` |
| TC2 | `status=completed` o `not-completed` (default `completed`) | `avg_completed_tasks_per_user` + `status_filter` | promedio; `status_filter` == solicitado | `avgGroupTasksPerUser` + `group` |

Semántica del campo de TC2: con `completed` es el promedio de completadas; con `not-completed`, el de **no completadas** (nombre del campo engañoso, contenido
solo en el adapter). Con `all` el campo coincide con completadas; TC2 no ofrece `all`.

### TC3: `GET /tasks/by-status?status=<all|completed|not-completed>`

Respuesta (observada, sin `response_model`): `{ status_filter: string, items: [{ status: string|null, count: int }] }`, sin `ORDER BY`.
Valida `status_filter` igual al solicitado, `items` array, `status` texto o `null`, `count` entero seguro `>= 0`. Cualquier ítem inválido invalida el bloque.
`not-completed` excluye `status` nulo (`status != 'completed'` en SQL); `all` sí puede traer `null`.

### TC4, TC5, TC6: `GET /challenges/summary` (sin parámetros)

Respuesta (observada, `ChallengesSummaryDTO`): `{ total_challenges: int, avg_challenges_per_user: number|null, avg_completed_challenges_per_user: number|null }`.

| Bloque | Campo | Validación | Hoy en el repositorio |
|---|---|---|---|
| TC4 | `total_challenges` | conteo | `COUNT(*)` de `fact_challenges` (no cuenta instancias de competencia distintas; tabla vacía) |
| TC5 | `avg_challenges_per_user` | promedio | no representa participaciones por usuario |
| TC6 | `avg_completed_challenges_per_user` | promedio | `status='completed'` de `fact_challenges`; no es finalización individual |

Un único recurso alimenta a los tres. Cada campo se valida solo si su bloque está habilitado (FR-029): que traiga los tres no habilita los demás.

## Normalización numérica

| Campo | Entrada aceptada | Entrada inválida |
|---|---|---|
| promedios (TC1, TC2, TC5, TC6) | `number` finito `>= 0`; string `/^\d+(\.\d+)?$/` → `Number`; `null` → "sin datos" | negativo, `NaN`, texto no numérico, booleano, objeto, ausente |
| conteos (TC3 `count`, TC4) | `number` entero seguro `>= 0` (`4.0` ok) | string, decimal no entero, negativo, ausente |

Nunca se convierte a cero. `0` es un valor; `null` es ausencia; inválido es error (FR-014).

## Revisión local 26/10/2026

P3 cerrado para TC1/TC2 y P1 comprobado en el origen de muestra: 5 usuarios/3 tareas → 0,6 / 0,4 / 0,2, usuarios sin tareas → 0, población vacía → null, eco correcto, caché fría/caliente y dos clientes. Claves de tareas v2 sin promedios antiguos. TC1/TC2 habilitados; TC4–TC6 conservan sus gates. `contractRevision=P3-tareas-P10-20261026`; backendRevision por SHA-256 y responsable/fecha en [evidencia](../../../docs/verificacion-tareas-pais.md). La auditoría anterior queda como antecedente. No implica ejecución del ETL de Firebase original.

## Condiciones de habilitación por métrica

Para cada métrica el cambio de `availability` debe adjuntar: gates cerrados con enlace, revisión de contrato fechada, ejecución de la prueba de contrato real
descrita, y resultado esperado. Hasta entonces, `enabled: false`.

| Métrica | Condiciones | Contrato esperado | Evidencia necesaria |
|---|---|---|---|
| TC3 | Sesión y cliente de 001 implementados; P1 verificado en el entorno de integración; contrato y rótulos de FR-010 | §arriba, `by-status` | Prueba MSW + prueba real: dataset del ejemplo (`Completada 2`, estado distinto 1) con los tres filtros; `items: []`; orden determinista; CORS real desde `http://localhost:5173` |
| TC1 | P3 cerrado (divisor = todos los usuarios; población vacía → `null`); P1 | `avg_tasks_per_user = tareas / COUNT(dim_users)` | Ejemplo de tareas (5 usuarios, 3 tareas): `0,6`; `dim_users` vacío: `null`; con caché vacía y caché poblada; contrato §6 actualizado con revisión |
| TC2 | P3; P1 | `avg_completed_tasks_per_user` con eco `status_filter` correcto | Mismo ejemplo: `completed` → `0,4`, `not-completed` → `0,2`; eco coincide; caché frío/caliente |
| TC4 | P4 (modelo de competencia y carga ETL con conteo de instancias distintas); E4 (identidad de instancia) | `total_challenges` = instancias distintas, incluida sin participantes; no cuenta participantes ni catálogo sin instancia | Ejemplo de competencias: `2` (no 5, no 1); tabla de modelo y ETL cargada con datos de referencia; contrato Firestore actualizado |
| TC5 | TC4 + E2 (regla de participación) + P3 | `avg_challenges_per_user` = participaciones ÷ todos los usuarios | Ejemplo: 5 ÷ 10 = `0,5` (no `1,0` ni `0,1`); participaciones cargadas desde el contrato (no inferidas por membresía) |
| TC6 | TC4 + E3 (evidencia individual de finalización) + P3 | `avg_completed_challenges_per_user` = finalizaciones individuales válidas ÷ todos los usuarios | Ejemplo: 3 ÷ 10 = `0,3` (no `0,6` ni `3`); la finalización grupal no cuenta |

Qué **no** habilita: aparición del campo numérico, valor `0`, valor plausible, versión de la API, variable de entorno, cambio de forma de la respuesta o
una prueba solo con datos simulados.

## Estado observado en el repositorio (2026-10-13, sin verificación)

| Pendiente | Observación | Efecto en este plan |
|---|---|---|
| P1 CORS | `main.py` registra `CORSMiddleware` solo si `cors_allow_origins` (config) no está vacío; no hay valor por defecto ni verificación desde navegador | No cierra P1: depende de configurar el origen y probar un preflight real |
| P3 divisor | `analytics_repository.py` divide por `COUNT(*) FROM dim_users` con `NULLIF` (cambio local, sin ejecución de tests ni revisión); el contrato compartido y la spec aún dicen "no aplicado" | No habilita TC1/TC2/TC5/TC6: falta evidencia con el ejemplo, contrato actualizado y revisión |
| P4, E2, E3, E4 | Sin cambio observado; `fact_challenges` sin modelo de competencia | TC4–TC6 siguen `disabled` |
| P9 | `by-status` sin `response_model` | No bloquea: el adapter valida |

## Mensajes de "No disponible por ahora" (FR-017, FR-028)

- TC1 y TC2: "No disponible por ahora: el cálculo del promedio está en revisión".
- TC4: "No disponible por ahora: las competencias todavía no se incluyen en las estadísticas".
- TC5 y TC6: "No disponible por ahora: la app todavía no registra el progreso de los desafíos por usuario".

Sin nombres de campos, ETL, endpoints ni códigos; sin "0" ni "Sin datos"; sin "Reintentar".
