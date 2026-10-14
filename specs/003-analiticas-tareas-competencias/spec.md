# Feature Specification: Analíticas de Tareas y Competencias

**Feature Branch**: `003-analiticas-tareas-competencias`
**Created**: 2026-10-13
**Status**: Draft con aclaraciones del usuario del 2026-10-13 (ver "Aclaraciones"; sin aprobación del equipo completo). Bloqueos vigentes: P3 para TC1 y TC2; P4, contrato de Firestore y ETL para TC4; esos más P3 y datos individuales para TC5 y TC6
**Input**: User description: "003-analiticas-tareas-competencias: que Admin y SUPERADMIN consulten
estadísticas globales de tareas, competencias y desafíos (promedio de tareas registradas por usuario,
promedio de tareas completadas por usuario, tareas por estado, cantidad total de competencias,
promedio de competencias en las que participa cada usuario y promedio de desafíos completados por
usuario), mediante indicadores, filtros soportados por la API y visualizaciones comprensibles, en una
sección 'Tareas y competencias' que convive con 'Actividad y uso' de 002."

## Objetivo, alcance y exclusiones

**Objetivo**: que cualquier administrador autenticado vea cuántas tareas registran los usuarios, en
qué estado están y cuánta participación y cumplimiento hay en competencias y desafíos, sin que el
panel invente, redefina, combine ni oculte ningún dato. Es un módulo de **analíticas agregadas de
solo lectura**, no una herramienta para intervenir en las tareas, grupos o desafíos de los usuarios.

**Incluye** (referencias `A#` y `§` al contrato `docs/contrato-apiadmin.md`; `TC1`–`TC6` son
identificadores propios de esta spec, en el orden pedido):

| Id | Métrica | Analítica | Endpoint y campo | Estado en v1 |
|---|---|---|---|---|
| TC1 | Promedio de tareas registradas por usuario | A7 | `GET /api/admin/analytics/tasks/summary` → `avg_tasks_per_user` | **Bloqueada por P3** |
| TC2 | Promedio de tareas completadas (o no completadas) por usuario | A8 | `GET /api/admin/analytics/tasks/summary` → `avg_completed_tasks_per_user` | **Bloqueada por P3** |
| TC3 | Tareas por estado | A8b | `GET /api/admin/analytics/tasks/by-status` → `items` | Habilitada (cantidades, no promedios) |
| TC4 | Cantidad total de competencias | A5 | `GET /api/admin/analytics/challenges/summary` → `total_challenges` | **Bloqueada por P4** (identidad, modelo, carga y conteo de competencias), contrato de Firestore y ETL; **no** requiere P3 ni progreso individual |
| TC5 | Promedio de competencias en las que participa cada usuario | A4 | `GET /api/admin/analytics/challenges/summary` → `avg_challenges_per_user` | **Bloqueada por P3, P4**, contrato de Firestore y ETL, y por la regla de participación (E2) |
| TC6 | Promedio de desafíos completados por usuario | A12 | `GET /api/admin/analytics/challenges/summary` → `avg_completed_challenges_per_user` | **Bloqueada por P3, P4**, contrato de Firestore y ETL, y por la validación de finalizaciones (E3) |

Que dos métricas compartan endpoint o respuesta **no** las hace equivalentes: cada una tiene su
definición, su estado y su disponibilidad (FR-002, FR-022).

**Excluye**:
- Crear, modificar o eliminar tareas, grupos, competencias o desafíos; acciones de intervención sobre
  tareas o usuarios; listados o rankings individuales; títulos de tareas e identificadores de usuario.
- Actividad y tiempo de pantalla (002); demografía y dispositivos (género, país, marca, edad: 004), perfil
  propio (005) y gestión de administradores (006) (ver "Organización de features").
- Filtros temporales, demográficos, por grupo, por región o por usuario: la API de estos endpoints no
  los admite (§12), y el panel no los simula.
- Exportaciones, actualización en tiempo real y ejecución manual del ETL.
- Requisitos pospuestos con trazabilidad propia: ver "Requisitos pospuestos (fuera de v1)".

### Qué se puede calcular hoy (verificado contra el código)

| Métrica | ¿Está el dato en el modelo actual? | ¿El cálculo actual de la API cumple la definición de esta spec? | Resultado |
|---|---|---|---|
| TC1 | Sí: `fact_tasks` (con FK a `dim_users`) y `dim_users` | **No**: divide solo por usuarios con al menos una tarea (`AVG` sobre `GROUP BY user_id`) | Bloqueada por P3 |
| TC2 | Sí, igual que TC1 | **No**: mismo denominador | Bloqueada por P3 |
| TC3 | Sí: `fact_tasks` | **Sí**: `COUNT(*) GROUP BY status`; no tiene denominador | **Habilitada** |
| TC4 | **No**: `fact_challenges` está siempre vacía (el ETL descarta todos los desafíos) y, aunque se cargara, tiene una fila por usuario-participante, sin entidad "competencia"; una competencia sin participantes no tendría fila | **No**: `COUNT(*)` cuenta filas por participante, no competencias | Bloqueada (P4; no depende de P3) |
| TC5 | **No**: no hay participaciones cargadas | **No**: denominador solo de usuarios con filas | Bloqueada |
| TC6 | **No**: no hay finalizaciones individuales cargadas | **No**: denominador solo de usuarios con filas | Bloqueada |

## Definiciones de negocio

Fuentes: contrato §7 (estados), §8 (competencias), §5 (A4, A5, A7, A8, A8b, A12), §13 (P3, P4) y §15.
Verificadas contra `analytics_repository.py`, `tablaGeneralAdmin.sql` y `transformers.py`.

**Estados de tarea** [Confirmado en código y contrato §7]
- **Completada**: `status` igual a `completed` (literal exacto).
- **No completada**: `status` distinto de `completed`. Incluye `pending` y **cualquier otro valor**
  (por ejemplo, una eventual cancelación). **No** incluye una tarea sin estado (`status` ausente): en
  SQL `!=` no la cuenta en ninguno de los dos grupos.
- **Pendiente** es solo el valor literal `pending`. "No completada" y "Pendiente" **no son
  sinónimos**.
- Los valores de `status` son libres: el ETL los copia tal cual desde Firestore y el esquema documenta
  `'pending' | 'completed' | ...`. En la base actual solo existe `pending` (contrato §7). La lista real
  de la app no está confirmada (E1).

**Promedio por usuario (D2)** [Confirmado en el contrato como objetivo; **no aplicado en APIAdmin**]
- Denominador: **todos los usuarios de la población consultada**, incluidos los que tienen cero
  tareas, participaciones o finalizaciones.
- Hay usuarios y ningún evento → el promedio es `0` (valor válido).
- No hay usuarios → el promedio es `null` ("sin datos"); no se divide por cero.
- La API de estos endpoints no recibe parámetros de población, así que la población es **todos los
  usuarios registrados** (los mismos que cuenta "Usuarios registrados" en 002, sin administradores).
- **Verificado**: hoy la API divide únicamente por usuarios que tienen filas en `fact_tasks` (o
  `fact_challenges`). No cumple D2. La corrección es P3 y le corresponde a APIAdmin: el frontend
  **nunca** corrige el denominador por su cuenta (FR-021).

**Competencias y desafíos (D3)** [Definición **aprobada** en contrato §8; el modelo **no** la representa]
- **Competencia**: una instancia de desafío asociada a un grupo (`group_id` + `challenge_id`).
- **Participación**: vínculo de un usuario con esa competencia.
- **Finalización individual**: cumplimiento de la competencia por un participante.
- Una competencia con cinco participantes cuenta como **una** competencia y hasta **cinco**
  participaciones.
- **Verificación del modelo actual**: `fact_challenges` tiene una fila por usuario y desafío
  (`UNIQUE (user_id, challenge_id)`, `user_id NOT NULL`); no separa competencia de participación. El
  ETL descarta todos los desafíos (`transform_challenge` devuelve `None`) porque en Firestore
  `groups/{id}/challenges/{id}` solo guarda la **definición** del desafío del grupo, sin usuario ni
  progreso individual. Por eso hoy `/challenges/summary` devuelve `total_challenges: 0` y promedios
  `null`. La definición está aprobada; la implementación (P4 y el contrato de Firestore) no existe.

**Significado de cada métrica de competencias** [Objetivo funcional confirmado por el usuario el
2026-10-13; los contratos de datos siguen pendientes]
- TC4 = cantidad de **instancias de competencia distintas**, no de participantes. Una competencia
  existente sin participantes cuenta como una y aporta cero participaciones y cero finalizaciones.
  Un desafío del catálogo sin instancia asociada a un grupo no cuenta como competencia.
- TC5 = **participaciones** (vínculos usuario–competencia) ÷ **todos los usuarios registrados**.
  Cada usuario cuenta una vez por competencia.
- TC6 = **finalizaciones individuales válidas** ÷ **todos los usuarios registrados**.
- Son tres cantidades distintas. Ninguna se obtiene de otra (FR-027).
- **No confirmado**: que ser miembro de un grupo equivalga a participar en todas sus competencias (no
  se infieren participaciones desde membresías; E2) ni qué valida una finalización (completar el
  desafío grupal no demuestra que cada integrante lo completó; E3).

**Identidad de una instancia de competencia** [Verificado; pendiente de confirmación externa: E4]
- `group_id` + `challenge_id` identifica una competencia **solo si** cada ejecución del mismo desafío
  en un grupo recibe un `challenge_id` distinto. Lo que existe hoy: Firestore
  `groups/{groupId}/challenges/{challengeId}` guarda la definición a nivel grupo (`dailyLimitMin`,
  `startDate`, `endDate`, `status`, `strictMode`), con un documento por `challengeId` dentro del
  grupo; el comentario de `transformers.py` y el contrato §8 no dicen si repetir un desafío crea
  un documento nuevo o reutiliza el mismo, y el ETL no lo resuelve. Mientras no se confirme, no se
  puede afirmar que la pareja distinga ejecuciones (p. ej. el mismo desafío repetido en fechas
  distintas). Si no las distingue, el contrato debe agregar un identificador de ejecución o usar
  la fecha de inicio. Esta spec no lo decide.

## Clarifications

### Session 2026-10-13

- Q: ¿Cómo debe habilitarse en el panel una métrica bloqueada (TC1, TC2, TC4, TC5, TC6) cuando su
  contrato quede resuelto? → A: Constante por métrica en el código del frontend, cambiada en un commit
  asociado a la versión del contrato y con su evidencia (FR-017, FR-029).
- Q: Mientras TC2 esté no disponible, ¿el selector "Completadas / No completadas" se muestra
  deshabilitado u oculto? → A: Oculto; solo se muestra "No disponible por ahora" y la definición
  esperada (US2.1, FR-017).
- Q: ¿Cómo se escribe la unidad con un valor singular (por ejemplo, 1 competencia)? → A: Singular solo
  para el entero 1 ("1 competencia", "1 tarea por usuario"); plural para cualquier otro valor,
  incluidos 0 y los decimales ("0,5 competencias por usuario") (FR-038, FR-040).
- Q: Si "Actualizar" o un reintento falla y el bloque ya tenía un resultado del mismo filtro, ¿se conserva
  el valor previo o se reemplaza por el error? → A: Se conserva con aviso de desactualizado, su "Última
  consulta" original y "Reintentar" ante falla de red o 5xx; una respuesta inválida o un 4xx muestran
  solo el error (FR-034, FR-035, US4.5).
- Q: ¿Los estados de tarea desconocidos ocupan una fila propia o se agrupan en "Otros" pasado un límite?
  → A: Una fila por estado, sin límite ni agrupación; el contenedor se desplaza si hace falta (FR-010,
  FR-011).

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Organización de features** (confirmada por el usuario el 2026-10-14; reemplaza la de cuatro specs
  del 2026-10-13): seis features. 001 acceso y sesión; 002 actividad y uso; 003 tareas y competencias
  (esta); 004 demografía y dispositivos; 005 perfil, email y contraseña; 006 gestión de administradores.
  004 ya tiene spec (`specs/004-analiticas-demografia/spec.md`); 005 y 006 aún no están creadas.
- **Ubicación**: la sección "Tareas y competencias" vive dentro del dashboard de 002 y reutiliza sus
  componentes y contratos compartidos.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, V, VI, VII
  y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md` §1, §5 (A4, A5, A7, A8, A8b, A12), §7, §8, §9.3,
  §10, §11, §12, §13, §15. OpenAPI de referencia: `docs/openapi-apiadmin.json`. Cálculos verificados
  contra `APIAdmin/FastApi/service/app/{routers,services,repositories,dto}`, `Analitycs/tablaGeneralAdmin.sql`
  y `Analitycs/service/app/etl/{transformers,etl_firestore_to_postgres}.py`. Listado original:
  `Analitycs/Analyticas del admin.txt` (idéntico a la copia de `APIAdmin/FastApi`).
- **Dependencia de 001** (`specs/001-acceso-panel/spec.md`, **aún no implementado**): se reutiliza su
  sesión, roles, protección de rutas, perfil, navegación, layout y tratamiento de 401/403/pérdida de
  red (001 FR-014 a FR-018, FR-021 y FR-019c). Esta feature no define otro login ni otro manejo de
  tokens.
- **Dependencia de 002** (`specs/002-analiticas-actividad/spec.md`, **aún no implementada**): se
  reutilizan el contenedor del dashboard, la sección "Actividad y uso" con la que convive, los
  estados de bloque, "Reintentar", "Actualizar", "Última consulta", el aviso de sincronización, los
  resultados conservados en memoria y la presentación (002 FR-002, FR-003, FR-037 a FR-049). Esta spec
  **no** duplica esas soluciones ni asume que existan; si al planificar falta alguno de esos
  contratos compartidos, se registra como dependencia en lugar de redefinirlo aquí.
- **Roles**: tanto `Admin` como `SUPERADMIN` pueden consultar estas analíticas. Ningún endpoint de
  analíticas distingue roles (verificado en el router: solo exige autenticación).
- **Dependencias externas** (detalle en "Contratos confirmados y pendientes"): **P3** (bloquea TC1,
  TC2, TC5 y TC6), **P4** y el **contrato de Firestore** entre App, API y Firebase/Integración
  (bloquean TC4, TC5 y TC6), cambios de ETL, P1 (CORS, pendiente en `APIAdmin/FastApi`) y P9
  (OpenAPI, no bloqueante). Ninguna corrección está aplicada.
- **Confirmaciones pendientes** (externas, no declaradas resueltas): vocabulario de estados de tarea
  (E1), regla de participación (E2), validación de finalizaciones (E3) e identidad de una instancia
  de competencia (E4), con responsables y condiciones en "Pendientes externos".

## Comportamiento sin conexión

Requiere conexión con APIAdmin. Las estadísticas son una **fotografía** de los datos sincronizados
desde la app cada 12 horas, no tiempo real, y "Actualizar" no ejecuta el ETL. Los tres conceptos de
tiempo (frecuencia del ETL, TTL de caché del servidor y hora de consulta), la política de conservar
resultados solo en memoria y el tratamiento de la pérdida de red son los de 002 (FR-040, FR-041) y
001 (FR-018); esta feature los reutiliza sin cambios. Los tres endpoints de esta feature usan el TTL
`cache_ttl_default` de 600 s (`config.py`); es un detalle interno que la interfaz no muestra ni
menciona.

Como el ETL solo inserta y actualiza (`ON CONFLICT DO UPDATE`, sin `DELETE`), una tarea eliminada en
la app no se descuenta de las estadísticas por ese motivo (Assumptions).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver las tareas por estado (Priority: P1)

El administrador ve cuántas tareas hay en cada estado, y puede quedarse solo con las completadas o
con las no completadas.

**Why this priority**: es la única métrica de tareas que hoy se calcula correctamente con la API y
permite distinguir completadas de no completadas desde el primer día. Valida la sección y el filtro de
estado.

**Independent Test**: con APIAdmin real o simulado, mostrar el bloque con cada filtro; repetir con
`items` vacío, con un estado desconocido, con estado ausente, con una respuesta inválida y con la API
apagada.

**Acceptance Scenarios**:

1. **Todos los estados** — **Given** `status_filter = "all"` e `items = [{completed, 2}, {pending, 1},
   {null, 1}]`, **When** ve el bloque, **Then** muestra barras y tabla con "Completada: 2",
   "Pendiente: 1" y "No informado: 1", unidad "tareas", alcance "Todo el historial disponible" y
   filtro "Todos los estados".
2. **Solo completadas** — **Given** el filtro "Completadas" y `items = [{completed, 2}]`, **When** lo
   aplica, **Then** muestra únicamente "Completada: 2" y el filtro vigente escrito.
3. **No completadas no es "pendientes"** — **Given** el filtro "No completadas" y
   `items = [{pending, 1}, {in_progress, 3}]`, **When** lo aplica, **Then** muestra "Pendiente: 1" y
   "in_progress: 3" (valor desconocido tal como llega, sin traducir ni fusionar con "Pendiente"), y el
   bloque explica que "No completadas" incluye todos los estados distintos de completada. Ningún
   título, rótulo ni nota presenta a todo el grupo como "Pendientes".
4. **Estado ausente** — **Given** una tarea sin estado, **When** el filtro es "Todos los estados",
   **Then** aparece como "No informado"; con "Completadas" o "No completadas" no aparece, porque la API
   no la incluye en esos filtros.
5. **Sin tareas** — **Given** `items = []`, **When** se ve el bloque, **Then** muestra el mensaje
   vacío del filtro vigente ("Todavía no hay tareas registradas", "No hay tareas completadas
   registradas" o "No hay tareas no completadas registradas"), sin barras ni ceros ficticios y sin
   tratarlo como error.
6. **Respuesta inválida** — **Given** una respuesta sin `items`, con un `count` negativo o no
   numérico, o con un `status_filter` distinto del solicitado, **When** llega, **Then** el bloque
   muestra "No se pudo interpretar la respuesta" con "Reintentar" y no muestra barras ni ceros.
7. **Cambios rápidos de filtro** — **Given** respuestas que llegan desordenadas tras varios cambios
   de filtro, **When** termina el último, **Then** el bloque muestra el resultado de la última
   selección; un resultado de otra selección nunca se presenta como el actual.
8. **Orden estable** — **Given** que la API devuelve `items` en cualquier orden, **When** se muestran,
   **Then** el orden visible es siempre el mismo para los mismos estados (FR-011).
9. **Sin valores derivados** — **Given** el bloque con datos, **When** se lee, **Then** no hay
   totales, porcentajes ni promedios calculados por el panel a partir de los conteos.

---

### User Story 2 - Ver promedios de tareas por usuario (Priority: P1, **bloqueada por contrato**)

El administrador ve cuántas tareas registra en promedio cada usuario y cuántas completa (o no completa),
contando a todos los usuarios registrados.

**Why this priority**: son dos de los seis indicadores pedidos y los más cercanos a la intención de
negocio del listado original. Su prioridad es de valor; su disponibilidad depende de P3.

**Independent Test**: mientras P3 esté pendiente, comprobar el estado "No disponible" y que no se
consulta. Una vez habilitadas, verificarlas con el "Ejemplo de cálculo (tareas)" y con respuestas
simuladas de `null`, `0` y campos faltantes.

**Acceptance Scenarios**:

1. **No disponible** — **Given** que APIAdmin divide solo por usuarios con tareas (P3 pendiente),
   **When** abre el dashboard, **Then** TC1 y TC2 muestran "No disponible por ahora: el cálculo del
   promedio está en revisión" y la definición esperada ("contará a todos los usuarios registrados,
   incluso a los que no tienen tareas"); **no** consultan `/tasks/summary`, no muestran ningún valor
   y TC2 no muestra su selector de filtro.
2. **Independencia de TC3** — **Given** TC1 y TC2 no disponibles, **When** se ve la sección, **Then**
   TC3 funciona con normalidad.
3. **TC1 habilitado** — **Given** el conjunto del "Ejemplo de cálculo (tareas)" y TC1 habilitado,
   **When** se ve, **Then** muestra "0,6 tareas por usuario" y no "1,5".
4. **TC2 completadas** — **Given** el mismo conjunto, **When** TC2 está en "Completadas", **Then**
   muestra "0,4 tareas por usuario" con el título "Promedio de tareas completadas por usuario"; no
   "1,0".
5. **TC2 no completadas** — **Given** el mismo conjunto, **When** cambia a "No completadas", **Then**
   el título pasa a "Promedio de tareas no completadas por usuario" y muestra "0,2 tareas por
   usuario" (la API entrega ese valor en `avg_completed_tasks_per_user`; el panel lo interpreta según
   `status_filter`, §7); no "0,5".
6. **Usuarios sin tareas** — **Given** usuarios registrados y ninguna tarea, **When** se ve TC1,
   **Then** muestra "0 tareas por usuario" como valor válido.
7. **Sin usuarios** — **Given** `null`, **When** se ve, **Then** muestra "Sin datos para calcular el
   promedio" y no un cero.
8. **Promedio positivo muy chico** — **Given** un promedio positivo menor que 0,01, **When** se ve,
   **Then** muestra "Menos de 0,01 tareas por usuario" y no "0".
9. **TC1 no depende del filtro** — **Given** TC1 con valor, **When** cambia el filtro de TC2 o su
   consulta falla, **Then** TC1 conserva su valor y su estado.
10. **Campos independientes** — **Given** una respuesta con `avg_tasks_per_user` válido y
    `avg_completed_tasks_per_user` ausente o no numérico, **When** llega, **Then** TC1 muestra su
    valor y solo TC2 muestra error con "Reintentar".

---

### User Story 3 - Ver competencias y desafíos completados (Priority: P2, **bloqueada por contrato**)

El administrador ve cuántas competencias hay, en cuántas participa en promedio cada usuario y cuántos
desafíos completa en promedio cada usuario.

**Why this priority**: es parte del alcance pedido, pero hoy no hay datos ni modelo que permitan
calcularla. Documenta el comportamiento esperado y evita mostrar ceros engañosos.

**Independent Test**: mientras esté bloqueada, comprobar que ninguno de los tres bloques consulta ni
muestra valores. Una vez habilitado cada bloque, verificarlo con el "Ejemplo de cálculo
(competencias)" mediante evidencia de contrato, no solo con respuestas simuladas.

**Acceptance Scenarios**:

1. **No disponible** — **Given** que `/challenges/summary` devuelve hoy `total_challenges: 0` y
   promedios `null` porque no hay datos cargados, **When** abre el dashboard, **Then** TC4 muestra
   "No disponible por ahora: las competencias todavía no se incluyen en las estadísticas", y TC5 y TC6
   muestran "No disponible por ahora: la app todavía no registra el progreso de los desafíos por
   usuario". **No** consultan el endpoint y **no** muestran "0", ni "Sin datos", ni valor alguno.
2. **Independencia de tareas** — **Given** los tres bloques no disponibles, **When** se ve la sección,
   **Then** los bloques de tareas funcionan según US1 y US2.
3. **Ejemplo habilitado** — **Given** el conjunto del "Ejemplo de cálculo (competencias)" y los tres
   bloques habilitados, **When** se ven, **Then** TC4 muestra "2 competencias", TC5 "0,5 competencias
   por usuario" y TC6 "0,3 desafíos completados por usuario"; ninguno de los valores inválidos
   listados en el ejemplo.
4. **Sin competencias** — **Given** el contrato habilitado y `total_challenges = 0`, **When** se ve
   TC4, **Then** muestra "0 competencias" ("Todavía no hay competencias") como valor válido; con
   usuarios y sin participaciones o finalizaciones, TC5 y TC6 muestran "0"; sin usuarios, `null` →
   "Sin datos para calcular el promedio".
5. **Habilitación por métrica** — **Given** que solo TC4 está habilitada (hay identidad, modelo, carga y
   conteo correcto de competencias, aunque todavía no haya progreso individual), **When** llega una
   respuesta con los tres campos, **Then** TC5 y TC6 siguen "No disponible por ahora" y no muestran
   los valores que vienen en esa respuesta.
6. **Sin equiparar** — **Given** los tres bloques habilitados, **When** se ven, **Then** cada uno
   indica con su título, unidad y ayuda si cuenta competencias, participaciones o finalizaciones, y
   ninguno se deriva de otro.
7. **Sin sustitutos** — **Given** que el contrato aún no está, **When** se ve la sección, **Then** no
   se rellena con datos de grupos ni de membresías.

---

### User Story 4 - Estados, errores, reintento, actualización y convivencia (Priority: P1)

Cada bloque se carga, falla y se reintenta por separado, y la sección convive con "Actividad y uso".

**Why this priority**: garantiza que un fallo aislado no inutilice el dashboard (Constitution VII).

**Independent Test**: simular con la API real o simulada una falla por bloque, pérdida de red, 401 y
403, con ambas secciones visibles.

**Acceptance Scenarios**:

1. **Convivencia** — **Given** el dashboard con "Actividad y uso" y "Tareas y competencias", **When**
   falla un bloque de una sección, **Then** el resto de esa sección y la otra siguen funcionando.
2. **Error de un bloque** — **Given** que `/tasks/by-status` responde 5xx, **When** se ve la sección,
   **Then** solo TC3 muestra el error con "Reintentar", y reintentar solo vuelve a pedir TC3.
3. **Endpoint compartido** — **Given** TC1 y TC2 habilitadas y `/tasks/summary` con 5xx, **When** se ve
   la sección, **Then** TC1 y TC2 muestran error, cada una con su propio "Reintentar", y TC3 no se
   afecta.
4. **Actualizar** — **Given** el dashboard cargado, **When** pulsa "Actualizar", **Then** se vuelven a
   consultar los bloques habilitados de esta sección con sus filtros actuales; los no disponibles no
   se consultan y no se dispara ningún ETL.
5. **Falla con resultado previo** — **Given** un resultado previo del mismo bloque y filtro, y una consulta
   que falla por red o con 5xx, **When** ocurre, **Then** el resultado sigue visible con el aviso
   "Los datos pueden estar desactualizados" (con "No se pudo conectar." si fue falla de red), su
   "Última consulta" original y "Reintentar"; una respuesta inválida o un 4xx muestran solo el error, y sin
   resultado previo de ese filtro, solo el error.
6. **401 / 403 / 422** — **Given** esas respuestas, **When** ocurren, **Then** 401 y vencimiento siguen
   001 FR-016; 403 informa "No tenés permiso para esta acción" en el bloque sin cerrar sesión
   (001 FR-017); 422 muestra un mensaje en español normalizado desde `detail` (texto o lista).
7. **Última consulta** — **Given** un bloque con respuesta correcta, **When** se muestra, **Then**
   figura "Última consulta: DD/MM/AAAA HH:MM" propia del bloque y el aviso "Los datos se sincronizan
   desde la app cada 12 horas".
8. **Respuesta tardía tras logout** — **Given** una consulta en vuelo, **When** el usuario cierra
   sesión o cambia de administrador, **Then** la respuesta se descarta y no queda ningún resultado
   (001 FR-019c; 002 FR-040).

---

### User Story 5 - Uso en celular y con teclado (Priority: P2)

La sección se lee y opera en pantallas de 320 px y solo con teclado.

**Why this priority**: Constitution VII exige adaptabilidad y accesibilidad.

**Independent Test**: recorrer la sección a 320, 768 y 1280 px y solo con teclado.

**Acceptance Scenarios**:

1. **Celular** — **Given** 320 px, **When** ve la sección, **Then** los bloques se apilan sin
   desplazamiento horizontal de la página; las barras y la tabla se adaptan o desplazan solo su
   contenedor.
2. **Teclado** — **Given** navegación solo con teclado, **When** recorre la sección, **Then** los
   selectores y botones se alcanzan en orden lógico, con foco visible, y se operan sin mouse.
3. **Alternativa textual** — **Given** el gráfico de TC3, **When** un usuario de lector de pantalla lo
   recorre, **Then** dispone de una tabla con los mismos valores, unidad y filtro.
4. **Color** — **Given** barras y estados, **When** se ven, **Then** el significado no depende solo del
   color.

---

### Edge Cases

- **Estado `NULL` en la base**: TC1 cuenta esa tarea (cuenta todas las filas); TC3 con "Todos los
  estados" la muestra como "No informado"; con "Completadas" o "No completadas" no aparece. Por eso la
  suma de completadas y no completadas puede ser menor que el total: el panel no asume que coincidan.
- **Estado con otra mayúscula o espaciado** (por ejemplo `Completed`): la API lo trata como "no
  completada"; el panel no lo normaliza ni lo reubica, lo muestra tal como llega.
- **Estados desconocidos** (cancelada u otros): se muestran con su valor, sin traducción ni
  equivalencia inventada, y forman parte de "No completadas".
- **Dos estados con el mismo rótulo visible**: se conservan como filas separadas y la tabla las
  distingue.
- **Sin tareas** y **sin usuarios**: `items = []` es vacío (TC3); `null` es "sin datos" (TC1, TC2, TC5,
  TC6) y no se muestra como cero. Con usuarios y sin eventos, tras P3, el valor es `0`.
- **Hoy, sin usuarios con tareas**: la API devuelve `null` aun con usuarios registrados (promedio de un
  conjunto vacío). Tras P3 pasa a `0`. El panel no interpreta ni corrige esa diferencia: bloquea los
  promedios hasta P3.
- **`avg_completed_tasks_per_user` con `not-completed`**: contiene el promedio de no completadas (§5
  A8, §7). `completed` y `all` devuelven el mismo promedio de completadas.
- **Promedios recibidos como texto numérico** (`"0.6000000000000000"`, §9.1): se normalizan a número;
  cualquier otro texto es respuesta inválida, nunca cero.
- **Conteos recibidos como decimal** (`2.0`): se muestran como enteros.
- **Valores no numéricos, negativos o no finitos**: respuesta inválida del bloque, nunca 0.
- **`status_filter` distinto del solicitado**: respuesta inválida; no se muestra como resultado de la
  selección actual.
- **`/challenges/summary` con ceros hoy**: `total_challenges: 0` es un entero válido en apariencia, pero
  significa "no hay datos cargados", no "no hay competencias"; por eso el bloque no consulta (FR-028).
- **Competencia sin participantes**: cuenta como una competencia en TC4 y aporta cero participaciones y
  cero finalizaciones. El modelo actual no puede representarla (`fact_challenges` exige usuario): es
  parte del contrato de P4. Un desafío del catálogo sin instancia asociada a un grupo no cuenta.
- **Cambios de filtro durante un reintento o una actualización**: solo cuenta la selección vigente.
- **Cambio de administrador o cierre de sesión con resultados conservados**: se eliminan.
- **Rol**: la visibilidad de la sección no depende del rol.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y estructura**

- **FR-001**: El dashboard MUST incluir una sección titulada exactamente "Tareas y competencias",
  disponible para `Admin` y `SUPERADMIN` autenticados y protegida por la sesión de 001. Sin sesión válida
  no se muestra contenido ni se consultan los endpoints. La sección MUST convivir con "Actividad y uso"
  de 002 sin modificar sus bloques, filtros, estados ni consultas, y MUST NOT crear otra ruta de
  autenticación.
- **FR-002**: Cada métrica TC1–TC6 MUST ser un bloque independiente, con su propio estado de carga,
  valor, sin datos, vacío, error, reintento y no disponible. Un fallo de un bloque, incluso uno que
  comparte endpoint con otro, MUST NOT inutilizar los demás bloques ni la otra sección.
- **FR-003**: La feature MUST reutilizar de 001 la sesión, roles, protección de rutas, cliente HTTP,
  configuración de URL y tratamiento de 401/403/red, y de 002 el contenedor, los estados de bloque,
  "Reintentar", "Actualizar", "Última consulta", el aviso de sincronización, los resultados
  conservados y la presentación. MUST NOT duplicarlos ni redefinirlos, y MUST NOT asumir que estén
  implementados.
- **FR-004**: La sección MUST ser de solo lectura y agregada. MUST NOT ofrecer crear, modificar ni
  eliminar tareas, grupos, competencias o desafíos, ni mostrar o pedir títulos de tareas, identificadores
  de usuario, listados individuales ni rankings.
- **FR-005**: El panel MUST NOT ofrecer filtros temporales, demográficos, por grupo, región o usuario,
  ni ningún otro que los endpoints no admitan. El único filtro de la sección es el de estado de tarea
  (FR-006).

**Filtro de estado de tareas**

- **FR-006**: El filtro de estado MUST existir solo en TC2 y TC3 y afectar solo al bloque en que se
  elige. TC1, TC4, TC5 y TC6 MUST NOT tener filtro y su valor MUST NOT cambiar al cambiarlo. MUST NOT
  existir un filtro global que parezca afectar a bloques que no filtra, ni a competencias o desafíos.
- **FR-007**: TC3 MUST ofrecer "Todos los estados" (por defecto, `all`), "Completadas" (`completed`) y
  "No completadas" (`not-completed`). TC2 MUST ofrecer "Completadas" (por defecto, `completed`) y "No
  completadas" (`not-completed`), y MUST NOT ofrecer "Todas": para `all` y `completed` la API entrega el
  mismo promedio de completadas, así que ofrecerlo mostraría lo mismo con otro rótulo. Cada bloque MUST
  mostrar en texto el valor de su filtro vigente.
- **FR-008**: Al cambiar un filtro, el panel MUST descartar la respuesta en vuelo de la selección
  anterior (002 FR-008) y MUST NOT mostrar un resultado de otra selección como si fuera el de la actual.
  Una respuesta cuyo `status_filter` no coincida con la selección solicitada MUST tratarse como inválida.

**Estados de tarea**

- **FR-009**: El panel MUST usar las definiciones de "Definiciones de negocio": completada =
  `completed` literal; no completada = distinto de `completed` (incluye `pending` y otros valores, no
  incluye estado ausente). MUST NOT presentar "No completadas" como "Pendientes" ni suponer que todo
  estado distinto de completada es pendiente. El rótulo "Pendiente" MUST reservarse para el valor
  `pending`.
- **FR-010**: Rótulos de estado en TC3: `completed` → "Completada"; `pending` → "Pendiente"; ausente →
  "No informado"; cualquier otro valor MUST mostrarse tal como llega, sin traducir, agrupar ni inventar
  equivalencias. La descripción del filtro "No completadas" MUST aclarar que incluye todos los estados
  distintos de completada.
- **FR-011**: Como la API no ordena `items`, el panel MUST mostrarlos en un orden determinista y
  estable: "Completada", "Pendiente", los demás estados por nombre ascendente y "No informado" al final.
  El orden MUST NOT alterar conteos ni fusionar filas. Cada estado MUST ocupar una fila propia, sin
  límite ni agrupación en "Otros"; si no entran, el contenedor se desplaza.

**Promedios por usuario (D2)**

- **FR-012**: Definición requerida (D2): promedio por usuario = cantidad de eventos considerados de la
  población ÷ total de usuarios de la población, incluidos quienes tienen cero eventos. Hay usuarios y
  ningún evento → `0`. No hay usuarios → `null`; no se divide por cero.
- **FR-013**: Población: todos los usuarios registrados (la API no admite parámetros de población).
  Alcance temporal: todo el historial sincronizado; los endpoints no reciben período. Cada visualización
  MUST indicarlo ("Todo el historial disponible").
- **FR-014**: `0`, `null` y respuesta inválida MUST mostrarse de forma distinta: `0` es un valor válido;
  `null` es "Sin datos para calcular el promedio"; una respuesta inválida es un error.
- **FR-015**: TC1 MUST consultar `GET /api/admin/analytics/tasks/summary` y leer `avg_tasks_per_user`.
  Numerador: tareas de **cualquier estado**, incluido el estado ausente. Unidad: "tareas por usuario".
  Su valor MUST NOT depender del filtro de estado (la API lo calcula sobre todas las tareas con
  cualquier `status`).
- **FR-016**: TC2 MUST consultar `GET /api/admin/analytics/tasks/summary?status=completed|not-completed`
  y leer `avg_completed_tasks_per_user`. Numerador: tareas completadas (filtro "Completadas") o no
  completadas (filtro "No completadas"). Cuando `status_filter` es `not-completed`, el campo contiene el
  promedio de **no completadas** y el título MUST ser "Promedio de tareas no completadas por usuario";
  en los demás casos, "Promedio de tareas completadas por usuario". Unidad: "tareas por usuario".
- **FR-017**: Mientras la API calcule el denominador solo con usuarios que tienen tareas (estado
  verificado en `analytics_repository.py`; P3 no aplicada), TC1 y TC2 MUST permanecer en "No disponible
  por ahora: el cálculo del promedio está en revisión", MUST NOT consultar `/tasks/summary`, MUST NOT
  mostrar valores ni el selector de filtro de TC2 y MUST NOT corregir, aproximar ni renombrar el cálculo actual (por ejemplo, ofreciéndolo
  como "promedio entre usuarios con al menos una tarea"). La habilitación MUST ser un cambio
  deliberado asociado a la versión de contrato que cierre P3, con la evidencia del "Ejemplo de cálculo
  (tareas)". El mecanismo es una constante de disponibilidad por métrica en el código del frontend,
  que cambia solo en un commit; MUST NOT habilitarse por variable de entorno, por la forma de la
  respuesta ni por una consulta de versión a la API.

**Tareas por estado (TC3)**

- **FR-018**: TC3 MUST consultar `GET /api/admin/analytics/tasks/by-status?status=all|completed|not-completed`
  y mostrar `items` (`{status, count}`) como barras horizontales con valor visible y una tabla accesible.
  Unidad: "tareas". Es un **conteo por estado**, no un promedio ni un porcentaje.
- **FR-019**: TC3 MUST NOT calcular ni mostrar totales, porcentajes ni promedios a partir de los
  conteos (requisito pospuesto RP-01), ni sumar respuestas de filtros distintos para reconstruir "Todos".
- **FR-020**: `items` vacío MUST mostrarse como estado vacío con el mensaje del filtro vigente (US1.5),
  sin barras ni ceros. Una respuesta sin `items`, con `count` no entero, negativo o no finito, o con
  `status` que no sea texto ni ausente, MUST mostrarse como error del bloque.

**Integridad de los valores**

- **FR-021**: El panel MUST NOT derivar ningún valor de la sección combinando respuestas de endpoints o
  bloques distintos (por ejemplo, dividir un conteo de TC3 por "Usuarios registrados" de 002, multiplicar
  un promedio por el total de usuarios o sumar `completed` y `not-completed`), ni modificar el denominador
  de un promedio. Cada valor MUST salir de **un campo de una respuesta** con su definición. Motivo: las
  respuestas se calculan y se guardan en caché por separado y no hay garantía de que correspondan a la
  misma población y sincronización.
- **FR-022**: Cada bloque MUST validar solo los campos que usa. Una respuesta válida para un bloque MUST
  NOT validar otro (por ejemplo, `avg_tasks_per_user` presente no valida `avg_completed_tasks_per_user`).
  MUST NOT equiparar conteos con promedios ni métricas distintas por compartir endpoint o respuesta.

**Competencias y desafíos (D3)**

- **FR-023**: Definiciones aplicables a TC4–TC6: competencia, participación y finalización individual
  según "Definiciones de negocio". El panel MUST usar esos términos con ese significado y MUST NOT
  equiparar competencias con grupos ni con filas por usuario (Constitution V).
- **FR-024**: TC4 MUST consultar `GET /api/admin/analytics/challenges/summary` y leer `total_challenges`.
  Definición requerida: cantidad de **instancias de competencia distintas**, no de participantes. Una
  competencia sin participantes cuenta como una; un desafío del catálogo sin instancia asociada a un
  grupo no cuenta. La identidad de la instancia la fija el contrato (E4; `group_id` + `challenge_id`
  solo si distingue ejecuciones). Unidad: "competencias".
- **FR-025**: TC5 MUST leer `avg_challenges_per_user`. Definición requerida: participaciones ÷ total de
  usuarios de la población (D2 + D3). Unidad: "competencias por usuario". Título: "Competencias en las
  que participa cada usuario (promedio)".
- **FR-026**: TC6 MUST leer `avg_completed_challenges_per_user`. Definición requerida: finalizaciones
  individuales válidas ÷ total de usuarios de la población (D2 + D3). Unidad: "desafíos completados por
  usuario". Título: "Desafíos completados por usuario (promedio)". Qué hace "válida" a una finalización
  lo define el contrato de P4 (E3); el panel no lo decide, y completar el desafío grupal no cuenta como
  finalización de cada integrante.
- **FR-027**: TC4, TC5 y TC6 MUST presentarse como cantidades distintas. MUST NOT derivarse una de otra
  (por ejemplo, TC5 × usuarios ≠ TC4) ni mostrarse como equivalentes.
- **FR-028**: Mientras P4, el contrato de Firestore y los cambios de ETL y API no estén aplicados (hoy
  `fact_challenges` está vacía y su modelo no distingue competencia de participación), TC4, TC5 y TC6
  MUST permanecer en "No disponible por ahora" con los textos de US3.1, MUST NOT consultar
  `/challenges/summary` y MUST NOT mostrar valores: ni los de la respuesta, ni "0", ni "Sin datos". Un
  `0` de la API hoy significa "no hay datos cargados", no "no hay competencias".
- **FR-029**: La habilitación de TC4, TC5 y TC6 MUST ser **por métrica** y un cambio deliberado asociado a
  la versión del contrato que cierre lo que cada una necesita, mediante la constante de disponibilidad
  por métrica de FR-017; no comparten un único bloqueo. TC4
  requiere identidad de la instancia (E4), modelo, carga y conteo correcto de competencias (P4), y
  **no** requiere progreso individual ni P3. TC5 requiere además participaciones explícitas (E2) y el
  denominador D2 (P3). TC6 requiere además evidencia individual de finalización (E3) y P3. Que la
  respuesta traiga los tres campos no habilita los demás.
- **FR-030**: Una vez habilitados, TC4 = `0` es un valor válido ("Todavía no hay competencias"); TC5 y
  TC6 = `0` es válido; `null` es "Sin datos para calcular el promedio". La verificación MUST hacerse con
  el "Ejemplo de cálculo (competencias)".
- **FR-031**: El panel MUST NOT reemplazar estas métricas con datos de grupos, membresías u otras tablas,
  ni inferir participación o finalización a partir de datos que no sean el contrato de P4 (ni
  participación desde membresía, ni finalización individual desde el cierre del desafío grupal).

**Estados, errores y frescura**

- **FR-032**: Cada bloque MUST distinguir y mostrar de forma diferente: **carga**, **valor** (incluido
  0), **sin datos** (`null`), **vacío** (`items` sin elementos), **error** (red, 5xx, respuesta inválida)
  y **no disponible por contrato pendiente** (TC1, TC2 por P3; TC4, TC5, TC6 por P4). "Sin datos" MUST
  reservarse a una métrica habilitada cuyo resultado legítimo sea `null`; una métrica sin cálculo o datos
  suficientes muestra "No disponible por ahora", sin consulta ni valor.
- **FR-033**: El adaptador MUST validar forma y tipos: promedios y conteos numéricos finitos y ≥ 0,
  conteos enteros (`2.0` se muestra como `2`), números recibidos como texto normalizados (§9.1) y texto no
  numérico como respuesta inválida. MUST tratar `detail` de error como `string` o lista (§10). Una
  respuesta inválida MUST mostrarse como error, nunca como 0 ni vacía.
- **FR-034**: Cada bloque con error MUST ofrecer "Reintentar", que solo repita ese bloque. "Actualizar"
  del dashboard MUST volver a consultar los bloques habilitados de la sección con sus filtros actuales y
  MUST NOT consultar los no disponibles. Ninguno dispara el ETL ni promete datos nuevos.
- **FR-035**: Cada bloque con resultado MUST mostrar "Última consulta: DD/MM/AAAA HH:MM" y la sección el
  aviso "Los datos se sincronizan desde la app cada 12 horas". El último resultado correcto por bloque y
  filtro se conserva solo en memoria y se elimina al recargar, cerrar sesión o cambiar de administrador
  (002 FR-040, FR-041). MUST NOT persistirse en almacenamiento del navegador. Si una consulta posterior
  falla por red o con 5xx, el resultado conservado del mismo bloque y filtro MUST seguir visible con el
  aviso de desactualizado, su "Última consulta" original y "Reintentar"; una respuesta inválida o un 4xx
  MUST mostrar solo el error.
- **FR-036**: 401, vencimiento, 403 y pérdida de red MUST seguir 001 (FR-016, FR-017, FR-018, FR-019c). El
  403 informa "No tenés permiso para esta acción" en el bloque; la excepción del 403 de §3.4 (cambio de
  contraseña) no aplica a analíticas.

**Presentación y accesibilidad**

- **FR-037**: Los valores individuales MUST mostrarse como indicadores y la distribución por estado como
  barras horizontales. MUST NOT usarse histogramas (ningún endpoint devuelve intervalos numéricos) ni
  gráficos que sugieran partes de un total no informado por la API.
- **FR-038**: Cada visualización MUST identificar métrica, unidad y alcance ("Todo el historial
  disponible") y el filtro vigente. Las unidades MUST coincidir con el cálculo real ("tareas",
  "tareas por usuario", "competencias", "competencias por usuario", "desafíos completados por
  usuario").
- **FR-039**: TC3 MUST ofrecer una tabla accesible o texto equivalente con los mismos valores, unidad y
  filtro (002 FR-045).
- **FR-040**: Los números MUST formatearse en español (separador de miles y coma decimal). Los conteos se
  muestran enteros y los promedios por usuario con hasta dos decimales. Un promedio positivo MUST NOT
  mostrarse como 0: si es menor que 0,01 se muestra "Menos de 0,01". La unidad concuerda en número: singular
  solo con el entero 1 ("1 competencia", "1 tarea por usuario") y plural con cualquier otro valor,
  incluidos 0 y los decimales ("0,5 competencias por usuario"); "Menos de 0,01" va en plural.
- **FR-041**: El diseño MUST usar los tokens de 001, apilarse sin desplazamiento horizontal desde 320 px,
  ser operable por teclado con foco visible y no depender solo del color (002 FR-047).
- **FR-042**: Todos los textos MUST estar en español y ser comprensibles para una persona no técnica. MUST
  NOT nombrar módulos o sistemas internos (APIAdmin, ETL, endpoints, Redis, Firestore) ni describir
  detalles de caché. Los mensajes de "no disponible" explican qué ocurre sin jerga.

### Key Entities

- **Bloque de analítica**: una métrica TC1–TC6 con endpoint, campo, filtro (si corresponde), estado y
  última consulta correcta.
- **Estado de bloque**: carga, valor, sin datos, vacío, error, desactualizado (con resultado conservado) o
  no disponible por contrato.
- **Disponibilidad de métrica**: habilitada o bloqueada por un contrato pendiente (P3, P4); es una
  constante por métrica en el código que se cambia solo en un commit deliberado, con la versión de
  contrato y su evidencia.
- **Tarea (agregada)**: unidad contada, con un estado; el panel nunca ve su título ni su usuario.
- **Estado de tarea**: completada, pendiente, otro valor registrado por la app, o no informado.
- **Filtro de estado**: `all`, `completed` o `not-completed`, propio de TC2 (sin `all`) y de TC3.
- **Población**: todos los usuarios registrados; denominador de todo promedio por usuario.
- **Promedio por usuario**: eventos de la población ÷ usuarios de la población; `0` si hay usuarios sin
  eventos; `null` si no hay usuarios.
- **Competencia**: instancia de desafío asociada a un grupo.
- **Participación**: vínculo de un usuario con una competencia.
- **Finalización individual**: cumplimiento de una competencia por un participante.
- **Resultado conservado**: último resultado correcto de un bloque y una selección, solo en memoria.
- **Requisito pospuesto**: requisito fuera de v1, con identificador `RP-##`, origen y condición para
  retomarlo.

## Contratos confirmados y pendientes

### Tareas (TC1–TC3)

| Aspecto | TC1 | TC2 | TC3 |
|---|---|---|---|
| Endpoint | `GET /api/admin/analytics/tasks/summary` | `GET /api/admin/analytics/tasks/summary` | `GET /api/admin/analytics/tasks/by-status` |
| Parámetros | `status` ∈ `all`\|`completed`\|`not-completed` (por defecto `all`); no afecta este campo | `status` ∈ `completed`\|`not-completed` (la API admite también `all`, equivalente a `completed`) | `status` ∈ `all`\|`completed`\|`not-completed` (por defecto `all`) |
| Respuesta [real] | `{"avg_tasks_per_user":1.0,"avg_completed_tasks_per_user":0.0,"status_filter":"all"}` | ídem; con `not-completed`, `avg_completed_tasks_per_user` = promedio de no completadas | `{"status_filter":"all","items":[{"status":"pending","count":1}]}` (sin `response_model`; `status` puede ser `null`) |
| Campo que lee el panel | `avg_tasks_per_user` | `avg_completed_tasks_per_user` (interpretado según `status_filter`) | `items[].status`, `items[].count` |
| Numerador (requerido) | Tareas de cualquier estado, incluido el estado ausente | Completadas (`status='completed'`) o no completadas (`status != 'completed'`, sin estado ausente) | — (conteo por estado) |
| Denominador (requerido) | Todos los usuarios registrados (D2) | Todos los usuarios registrados (D2) | — |
| Cálculo actual (verificado) | `AVG(cnt)` de `COUNT(*) GROUP BY user_id` en `fact_tasks`: solo usuarios con al menos una tarea | `AVG(cnt)` de `COUNT(*) FILTER (...) GROUP BY user_id`: solo usuarios con al menos una tarea | `SELECT status, COUNT(*) ... GROUP BY status` (con filtro: `= 'completed'` o `!= 'completed'`); sin `ORDER BY` |
| Población y alcance | Todas las tareas sincronizadas (usuarios de `dim_users`), todo el historial; sin período | Ídem | Ídem |
| Estados incluidos | Todos | `completed`, o todos los distintos de `completed` salvo ausente | Según filtro; el estado ausente solo con `all` |
| Unidad | tareas por usuario | tareas por usuario | tareas (cantidad) |
| Cero / `null` / vacío | `0` válido; `null` = sin datos; hoy `null` si no hay filas | Ídem | `items: []` = vacío; no hay filas de conteo 0 |
| Visualización | Indicador | Indicador + selector (2 opciones) | Barras horizontales + tabla + selector (3 opciones) |
| TTL de caché (no se muestra) | 600 s | 600 s | 600 s |
| Estado | **Bloqueada por P3** | **Bloqueada por P3** | **Confirmado** |

### Competencias y desafíos (TC4–TC6)

| Aspecto | TC4 | TC5 | TC6 |
|---|---|---|---|
| Endpoint | `GET /api/admin/analytics/challenges/summary` (sin parámetros) | ídem | ídem |
| Respuesta [real] | `{"total_challenges":0,"avg_challenges_per_user":null,"avg_completed_challenges_per_user":null}` | ídem | ídem |
| Campo que lee el panel | `total_challenges` | `avg_challenges_per_user` | `avg_completed_challenges_per_user` |
| Numerador (requerido) | Competencias distintas (`group_id` + `challenge_id`) | Participaciones (vínculos usuario–competencia) de la población | Finalizaciones individuales válidas de la población |
| Denominador (requerido) | — | Todos los usuarios registrados | Todos los usuarios registrados |
| Cálculo actual (verificado) | `COUNT(*) FROM fact_challenges`: filas por usuario-participante, no competencias | `AVG(cnt)` de `COUNT(*) GROUP BY user_id`: solo usuarios con filas; numerador por fila de usuario | `AVG(cnt)` de `COUNT(*) FILTER (status='completed') GROUP BY user_id`: solo usuarios con filas |
| Población y alcance | Hoy ninguna: `fact_challenges` siempre vacía; todo el historial una vez cargada | Ídem | Ídem |
| Unidad | competencias | competencias por usuario | desafíos completados por usuario |
| Cero / `null` / vacío | `0` válido una vez habilitada | `0` válido; `null` = sin datos | `0` válido; `null` = sin datos |
| Visualización | Indicador | Indicador | Indicador |
| TTL de caché (no se muestra) | 600 s | 600 s | 600 s |
| Estado | **Bloqueada** (P4, contrato de Firestore, ETL) | **Bloqueada** (P3, P4, contrato de Firestore, ETL) | **Bloqueada** (P3, P4, contrato de Firestore, ETL) |

### Ejemplo de cálculo (tareas)

Ejemplo ilustrativo, no es un dato real. Replica la forma de la fixture de pruebas de APIAdmin
(`tests/fixtures/postgres_fixture.sql`: cinco usuarios; `in_progress` es un valor de esa fixture, no está
confirmado que exista en la app). Cinco usuarios registrados: u1 tiene dos tareas (`completed` y
`in_progress`), u2 una tarea `completed`, u3, u4 y u5 ninguna.

| Valor | API hoy (solo usuarios con tareas: 2) | Requerido (D2, 5 usuarios) |
|---|---|---|
| TC1: promedio de tareas registradas | 3 ÷ 2 = **1,5** | 3 ÷ 5 = **0,6** |
| TC2 "Completadas" | 2 ÷ 2 = **1,0** | 2 ÷ 5 = **0,4** |
| TC2 "No completadas" | 1 ÷ 2 = **0,5** | 1 ÷ 5 = **0,2** |

TC3 no depende del denominador: "Todos los estados" = Completada 2 + in_progress 1; "Completadas" =
Completada 2; "No completadas" = in_progress 1 (no "Pendiente").

### Ejemplo de cálculo (competencias)

Ejemplo ilustrativo, no es un dato real: diez usuarios registrados y **dos** competencias: una en la que
participan cinco usuarios, de los cuales tres la completaron, y otra sin participantes.

| Valor | Resultado correcto (D2 + D3) | Resultados que NO son válidos |
|---|---|---|
| TC4: competencias | **2** | 5 (cuenta participantes, es lo que haría hoy el `COUNT(*)` de la API); 1 (omite la competencia sin participantes) |
| TC5: participaciones ÷ usuarios | 5 ÷ 10 = **0,5** | 1,0 (5 ÷ 5, solo usuarios con filas, cálculo actual); 0,1 (1 competencia ÷ 10 usuarios) |
| TC6: finalizaciones ÷ usuarios | 3 ÷ 10 = **0,3** | 0,6 (3 ÷ 5, cálculo actual); 3 (finalizaciones sin dividir) |

### Pendientes de APIAdmin, ETL y App

Ninguno de estos cambios está aplicado; esta spec no afirma lo contrario.

| Id | Qué falta | Afecta | Efecto en esta feature |
|---|---|---|---|
| **P3 / D2** | Divisor = todos los usuarios de la población (incluye ceros); población vacía → `null` | TC1, TC2, TC5, TC6 | **Bloquea** TC1 y TC2; condiciona TC5 y TC6 |
| **P4 / D3** | Modelar competencia (instancia grupal) separada de participación y finalización por usuario; contar competencias distintas | TC4, TC5, TC6 | **Bloquea** TC4, TC5 y TC6 |
| Contrato de Firestore | Acordar entre App, API y Firebase/Integración cómo se registra el progreso por usuario (hoy `groups/{id}/challenges/{id}` solo tiene la definición) | TC4, TC5, TC6 | Bloquea; Admin y ETL solo consumen ese contrato (§14) |
| ETL | Dejar de descartar desafíos (`transform_challenge`) y cargar competencia, participación y finalización | TC4, TC5, TC6 | Bloquea |
| P9 | `response_model` de `/tasks/by-status` y tipado de errores | TC3 | No bloquea; el adaptador valida |
| P1 | CORS | Todos | **Pendiente** en `APIAdmin/FastApi` (`app/main.py` sin `CORSMiddleware`); bloquea la integración desde el navegador, no las pruebas con API simulada |
| (nuevo) N1 | Aclarar en el contrato que A7 (`avg_tasks_per_user`) no depende del filtro | TC1 | No bloquea; ver Diferencias 2 |
| (nuevo) N2 | Precisar A4 y A12: numerador de TC5 = participaciones; TC6 = finalizaciones individuales válidas (registrado en el contrato el 2026-10-13 como objetivo) | TC5, TC6 | No bloquea hoy; necesario al cerrar P4 |
| (nuevo) N3 | Lista cerrada y significado de los estados de tarea de la app (E1) | TC3 | No bloquea |

### Diferencias detectadas frente a APIAdmin

1. **TC1 y TC2: denominador (D2 no cumplida)**. `average_tasks_per_user` y
   `average_completed_tasks_per_user` hacen `AVG(cnt)` sobre una subconsulta de `fact_tasks GROUP BY
   user_id`, así que excluyen a los usuarios sin tareas. **Corrección necesaria (P3)**: sumar las
   tareas consideradas y dividir por la cantidad de usuarios de `dim_users` (los usuarios de las
   tareas están en `dim_users` por FK, así que numerador y denominador comparten población), y
   devolver `null` solo si `dim_users` está vacía. El frontend no la reemplaza (FR-021).
2. **TC1: el filtro no se aplica**. El contrato (A7) decía "numerador según filtro", pero
   `tasks_summary` calcula `avg_tasks_per_user` siempre sobre todas las tareas, con cualquier
   `status`. Esta spec adopta lo verificado en el código (FR-015) y el contrato A7 se corrigió el
   2026-10-13 (ya no hay dos definiciones). N1 queda como aviso a APIAdmin.
3. **TC2: un campo con dos significados**. `avg_completed_tasks_per_user` contiene el promedio de
   no completadas cuando `status=not-completed`; con `completed` y `all` el valor es el mismo. El
   adaptador lo interpreta según `status_filter` (FR-016) y TC2 no ofrece "Todas" (FR-007).
4. **TC1/TC2: `null` hoy vs. `0` tras P3**. Hoy, sin filas en `fact_tasks`, el promedio es `null` aun con
   usuarios registrados; con D2 sería `0`. Otro motivo para no mostrar los valores actuales.
5. **TC3: forma y orden**. `/tasks/by-status` no declara `response_model` (el OpenAPI lo deja sin
   esquema), no tiene `ORDER BY`, y `status` puede ser `null` (el `GROUP BY` incluye esa fila solo con
   `all`). Con `completed` y `not-completed` el estado ausente se excluye, por lo que completadas más
   no completadas puede ser menos que el total. Por eso FR-011 y FR-020.
6. **Estados de tarea**. El esquema documenta `'pending' | 'completed' | ...`; la base actual solo
   tiene `pending` (§7). `in_progress` aparece solo en la fixture de pruebas. Falta la lista real de
   la app (N3, E1).
7. **TC4: se cuentan participantes**. `total_challenges = COUNT(*) FROM fact_challenges`; esa tabla
   tiene una fila por usuario y desafío, así que una competencia con cinco participantes daría 5 en
   vez de 1. Requiere P4 (contar `group_id` + `challenge_id` distintos).
8. **TC5 y TC6: denominador y significado del numerador**. Si la tabla se cargara tal como está, el
   numerador de `avg_challenges_per_user` sería participaciones por usuario y el de
   `avg_completed_challenges_per_user` finalizaciones por usuario (filas con `status = 'completed'`),
   con el mismo denominador incorrecto que tareas. El contrato (A4, A12) dice "competencias de la
   población" y "competencias completadas por la población", lo que es ambiguo: esta spec define
   participaciones y finalizaciones individuales (N2). Además `status` en `fact_challenges` solo
   serviría para TC6 si refleja el cumplimiento **del participante**; si el ETL lo llenara con el
   estado del desafío del grupo, contaría finalizaciones que no ocurrieron (E3).
9. **Competencias: datos de origen**. El ETL de `Analitycs/service` lee las definiciones de
   `groups/{id}/challenges/{id}` (`extract_challenges`), pero no existe tabla donde cargarlas
   (`fact_challenges.user_id` es `NOT NULL`): contar competencias (TC4) no depende del progreso por
   usuario, a diferencia de TC5 y TC6, pero igual requiere un cambio de modelo y de ETL. La copia del
   ETL en `APIAdmin/FastApi` es más antigua y lee una colección plana `challenges_progress` que el
   propio ETL de `Analitycs` indica que no existe; no se usa como evidencia.
10. **Competencias: membresía de grupo**. `fact_user_groups` (miembros por grupo) se carga, pero no tiene
    endpoint y el contrato no define que ser miembro implique participar en una competencia (E2). No se
    usa como sustituto (FR-031).
11. **Contrato §8 vs. esta spec**. El contrato decía que la interfaz muestra "Sin datos" con una nota
    para competencias; esta spec usa "No disponible por ahora" porque `total_challenges` devuelve un
    `0` que parecería un dato real. Alineado en el contrato (§8, §9.3, §14) el 2026-10-13 por decisión
    del usuario.
12. **Tareas eliminadas**. El ETL solo inserta y actualiza (no hay `DELETE`), así que las tareas
    eliminadas en la app no se descuentan por el ETL.
13. **Identidad de la competencia**. `group_id` + `challenge_id` (contrato §8) distingue ejecuciones solo
    si cada una usa un `challenge_id` distinto dentro del grupo; ni Firestore documentado ni el ETL lo
    garantizan (E4). `fact_challenges` hoy no tiene `group_id` en su clave única
    (`UNIQUE (user_id, challenge_id)`): el mismo `challenge_id` en dos grupos colisionaría para un
    usuario.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con una base de datos conocida, el bloque "Tareas por estado" muestra en el 100 % de las
  pruebas los mismos estados y cantidades que la respuesta, con los tres filtros, y su tabla coincide con
  las barras.
- **SC-002**: En el 100 % de las pruebas, ningún estado distinto de `pending` se rotula "Pendiente" y
  ningún título, rótulo o nota presenta "No completadas" como "Pendientes".
- **SC-003**: Ningún bloque muestra 0 cuando la respuesta es `null`, está ausente, es inválida o la
  métrica está no disponible; los cinco estados (valor, sin datos, vacío, error, no disponible) se
  distinguen en el 100 % de las pruebas.
- **SC-004**: Mientras P3 esté pendiente, TC1 y TC2 muestran "No disponible por ahora" y no envían ninguna
  consulta a `/tasks/summary` en el 100 % de las pruebas; mientras P4 y el contrato de Firestore estén
  pendientes, lo mismo ocurre con TC4, TC5 y TC6 y `/challenges/summary`.
- **SC-005**: Una vez habilitados TC1 y TC2, con el "Ejemplo de cálculo (tareas)" muestran 0,6, 0,4 y 0,2
  y ninguno de 1,5, 1,0 o 0,5.
- **SC-006**: Una vez habilitados TC4, TC5 y TC6, con el "Ejemplo de cálculo (competencias)" muestran
  2, 0,5 y 0,3 y ninguno de los valores inválidos listados.
- **SC-007**: Ningún valor de la sección se calcula combinando campos de respuestas distintas ni
  modificando un denominador: en el 100 % de las pruebas cada valor visible coincide con un único campo
  de una única respuesta, tras el formato.
- **SC-008**: En el 100 % de las pruebas con un bloque forzado a fallar, los demás bloques de ambas
  secciones siguen mostrando sus datos y "Reintentar" solo repite el bloque afectado.
- **SC-009**: Tras 20 cambios rápidos de filtro con respuestas desordenadas, el valor visible coincide
  el 100 % de las veces con la última selección.
- **SC-010**: Toda visualización muestra métrica, unidad, alcance ("Todo el historial disponible") y
  filtro vigente, y ninguna unidad contradice el cálculo documentado.
- **SC-011**: El gráfico de TC3 tiene tabla o texto equivalente con los mismos valores en el 100 % de los
  casos.
- **SC-012**: La sección se usa sin desplazamiento horizontal de la página a 320, 768 y 1280 px y todas
  sus acciones se completan solo con teclado.
- **SC-013**: Ante 401, vencimiento, logout o cambio de administrador, ningún resultado de esta sección
  queda visible ni se restaura con respuestas tardías, y no hay datos de estas analíticas en
  `localStorage`, `sessionStorage` ni IndexedDB.
- **SC-014**: Ningún mensaje de la sección nombra módulos internos ni detalles de caché, y la sección no
  ofrece ninguna acción de creación, edición o eliminación.

## Assumptions

- 001 y 002 se implementan antes o junto con esta feature (orden sugerido en `docs/features.md`: 001 →
  002 → 003 → 004). Sin la sesión de 001 y el contenedor de 002, esta no puede probarse.
- D2 y D3 están confirmadas en el contrato (`docs/contrato-apiadmin.md`, encabezado, §5 y §8), pero el
  propio contrato aclara que no implica acuerdo escrito del equipo completo y que los cambios de §13
  requieren implementación y validación entre áreas. Las aclaraciones del 2026-10-13 son del usuario,
  no del equipo completo. Esta spec es borrador hasta esa validación.
- Las pruebas de integración se hacen contra `APIAdmin/FastApi` real con CORS habilitado (P1, hoy
  pendiente). Las pruebas con API simulada no las sustituyen.
- La población de los promedios es la de todos los usuarios registrados porque los endpoints no reciben
  parámetros de población.
- Los valores por defecto de los filtros ("Todos los estados" en TC3, "Completadas" en TC2) son decisiones
  de diseño, no reglas de la API.
- La "sección" no agrega una ruta: vive en el dashboard de 002 (`/`); cómo se navega entre secciones lo
  define 002.
- "Tareas registradas" significa tareas sincronizadas por el ETL; las eliminadas en la app pueden seguir
  contadas (Diferencias 12).
- Los rótulos "competencias" y "desafíos completados" siguen el pedido original; el contrato usa
  "competencias" para las filas de `fact_challenges` y "competencias completadas" en A12 (N2).
- Los textos de los bloques no disponibles, los vacíos y los rótulos son propuestas de redacción
  ([Propuesta]), salvo los heredados de 001, 002 y el contrato.
- Se mantienen los tokens visuales, la accesibilidad y las herramientas decididas en 001/002; esta spec no
  agrega bibliotecas ni elige tecnología.
- Las analíticas se pueden consultar con el mismo resultado para `Admin` y `SUPERADMIN`.

## Requisitos pospuestos (fuera de v1)

No se simulan ni se aproximan en el frontend. Cada uno conserva su origen para retomarlo.

| Id | Requisito pospuesto | Origen | Qué se necesita para retomarlo |
|---|---|---|---|
| **RP-01** | Porcentaje por estado y total de tareas en "Tareas por estado" | Decisión de esta spec (DP-5): evitar valores derivados mientras la API no los entregue | La API devuelve totales o porcentajes en la misma respuesta, o el contrato confirma que derivarlos de `items` es válido |
| **RP-02** | Filtro por grupo o desglose de competencias por grupo | Exclusión pedida para 003; contrato §12 ("Listado de grupos": sin endpoint) | Endpoint de grupos y parámetros de filtro en APIAdmin |
| **RP-03** | Filtros temporales para tareas, competencias y desafíos (por ejemplo, por período) | Exclusión pedida para 003; el listado original no los pide y los endpoints no los admiten | Parámetros de período en los endpoints y catálogo de períodos acordado |

## Pendientes externos

Ninguno se declara resuelto ni bloquea especificar el frontend disponible (TC3 y los estados "No
disponible"). Cada uno condiciona la habilitación de métricas concretas.

| Id | Pendiente | Responsable | Condición de habilitación | Condiciona |
|---|---|---|---|---|
| **E1** (antes Q2) | Vocabulario completo de estados de tarea que escribe la app y su significado. Los filtros actuales (`completed`, `not-completed`) excluyen `null`; mientras tanto se rotulan `completed`, `pending` y `null`, y los demás valores se muestran tal como llegan | App/Android (confirma); C actualiza los rótulos | Lista cerrada documentada en el contrato §7 | TC3 (rótulos); no bloquea |
| **E2** (antes Q4) | Regla de participación: vínculo o regla explícita usuario–competencia acordada con App/API/Firebase. No se infiere desde membresías de grupo | App, API y Firebase/Integración | Contrato de Firestore con el vínculo, carga en ETL y numerador de participaciones en API | TC5 |
| **E3** (antes Q5) | Qué valida una finalización individual: evidencia por participante; completar el desafío grupal no la prueba | App, API y Firebase/Integración | Contrato con criterio y evidencia individual, carga en ETL y numerador de finalizaciones en API | TC6 |
| **E4** | Identidad de una instancia de competencia: si `group_id` + `challenge_id` distingue ejecuciones del mismo desafío (ver "Identidad de una instancia de competencia") | Firebase/Integración y App (confirman); API y ETL (modelan) | Identificador confirmado, modelo de competencia (P4) cargado por el ETL y conteo de distintas en API | TC4 (y la base de TC5 y TC6) |
| **P3** | Denominador con todos los usuarios | APIAdmin | Aplicado y verificado con el "Ejemplo de cálculo (tareas)" | TC1, TC2; además TC5 y TC6 |
| **P4** | Modelo de competencia, participación y finalización separados | APIAdmin, ETL y Firebase/Integración | Modelo, carga y conteo correctos | TC4; además TC5 y TC6 |

Habilitar cualquiera es un cambio deliberado asociado a la versión del contrato correspondiente (FR-017,
FR-029).

## Decisiones de clarificación

### Aclaraciones del usuario (sesión 2026-10-13)

Confirmaciones del usuario. No se atribuye aprobación al equipo completo ni a App, API o Firebase; esta
spec no pasó aún por `/speckit-clarify`.

- **Promedios de tareas**: se confirma el bloqueo de TC1 y TC2 hasta corregir P3. No se muestra el
  promedio entre usuarios con tareas bajo otro rótulo. El requisito sigue siendo dividir por todos los
  usuarios registrados, incluidos quienes tienen cero tareas (FR-012, FR-017). Resuelve Q1.
- **Disponibilidad**: una métrica sin cálculo o datos suficientes muestra "No disponible por ahora", sin
  consulta ni valor. "Sin datos" se reserva a una métrica habilitada cuyo resultado legítimo sea `null`
  (FR-028, FR-032). Contrato §8, §9.3 y §14 alineados.
- **Filtros**: independientes para TC2 y TC3, sin filtro global. TC1 representa todas las tareas y no
  cambia al filtrar TC2 (FR-006, FR-015). La contradicción de A7 se corrigió en el contrato.
- **Estados**: "No completadas" no significa "Pendientes". `completed` → "Completada", `pending` →
  "Pendiente", `null` → "No informado"; los demás se conservan separados, sin equivalencias inventadas
  (FR-009, FR-010). Los filtros actuales excluyen `null`; el vocabulario completo de Android sigue
  pendiente (E1).
- **Presentación**: orden estable de estados, indicadores para promedios y totales, barras con tabla
  accesible para cantidades por estado, hasta dos decimales y "Menos de 0,01" para promedios positivos
  menores (FR-011, FR-037, FR-039, FR-040).
- **Valores derivados**: porcentajes y totales derivados de TC3 quedan fuera de v1; no se combinan
  respuestas de consultas distintas (FR-019, FR-021, RP-01).
- **Ubicación**: la sección vive dentro del dashboard de 002 y reutiliza sus componentes y contratos
  compartidos (FR-001, FR-003).
- **Competencias (objetivo funcional)**: TC4 = instancias de competencia distintas, no participantes;
  TC5 = participaciones usuario–competencia ÷ todos los usuarios; TC6 = finalizaciones individuales
  válidas ÷ todos los usuarios. Una competencia sin participantes cuenta una vez en TC4 y aporta cero
  participaciones y finalizaciones. Un desafío del catálogo sin instancia asociada a un grupo no cuenta
  (FR-024 a FR-026). Resuelve la parte funcional de Q3.
- **Dependencias por métrica**: TC4 puede habilitarse con identidad, modelo, carga y conteo correcto de
  competencias aunque no haya progreso individual; TC5 y TC6 requieren además sus datos individuales y
  el denominador correcto (FR-029).
- **No confirmado**: que ser miembro de un grupo equivalga a participar (E2) ni qué valida una
  finalización (E3). No se infieren participaciones desde membresías ni finalizaciones desde el cierre
  grupal (FR-031).
- **Organización**: seis features (001 a 006), confirmada por el usuario el 2026-10-14; 004 es demografía y
  dispositivos, 005 perfil propio y 006 gestión de administradores. Reemplaza la organización de cuatro
  specs del 2026-10-13.

### Heredadas del contrato (`docs/contrato-apiadmin.md`)
- **D2** — promedios por usuario con todos los usuarios de la población en el denominador; población vacía →
  `null`. Aprobada como objetivo; P3 sin aplicar.
- **D3** — competencia = instancia de desafío asociada a un grupo; participación y finalización por usuario
  = registros separados. Definición aprobada; P4 sin aplicar y modelo ausente.

### Propuestas de esta spec, ahora confirmadas por el usuario
- **DP-1** — TC1 y TC2 bloqueadas hasta P3 (FR-017). Confirmada.
- **DP-2** — Habilitación por métrica (FR-028, FR-029). Confirmada y precisada: TC4 no depende de P3.
- **DP-3** — Filtro de estado propio de TC2 (sin "Todas") y de TC3, sin filtro global (FR-006, FR-007).
  Confirmada.
- **DP-4** — Orden determinista de estados en TC3 (FR-011). Confirmada.
- **DP-5** — Sin totales ni porcentajes en TC3 (FR-019, RP-01). Confirmada.
- **DP-6** — Hasta dos decimales y "Menos de 0,01" (FR-040). Confirmada.
- **DP-7** — "No disponible por ahora" y no "Sin datos" para métricas sin datos suficientes
  (FR-028, Diferencias 11). Confirmada.
- **DP-8** — La sección vive en el dashboard de 002 y no crea ruta propia (Assumptions). Confirmada.

### Estado de las preguntas anteriores
- **Q1**: resuelta (bloqueo confirmado).
- **Q2**: abierta, externa (E1).
- **Q3**: definición funcional confirmada; faltan el contrato de datos y la identidad de la instancia
  (E4, P4).
- **Q4**: abierta, externa (E2).
- **Q5**: abierta, externa (E3).
