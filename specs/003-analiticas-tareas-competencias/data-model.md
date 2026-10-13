# Data Model (estado del cliente): 003-analiticas-tareas-competencias

Estado solo en memoria del navegador. Nada se persiste. Los tipos completan los de 002; los nombres de archivo son
propuestos y se ajustan al árbol final de 002.

## 1. Identificadores y disponibilidad

```ts
type TcMetricId = "TC1" | "TC2" | "TC3" | "TC4" | "TC5" | "TC6";
type GateId = "P3" | "P4" | "E2" | "E3" | "E4";   // pendientes que bloquean; P1/P9/E1 no bloquean (ver plan)

type TcAvailability =
  | { enabled: false; gates: readonly GateId[]; pendingKind: "calc" | "model" | "individual"; }  // sin consulta
  | { enabled: true;  reviewRef: string };                                                        // evidencia obligatoria
```

| Id | Estado inicial | `gates` | `pendingKind` |
|---|---|---|---|
| TC1, TC2 | disabled | P3 | calc |
| TC3 | enabled | — | — |
| TC4 | disabled | P4, E4 | model |
| TC5 | disabled | P3, P4, E2, E4 | individual |
| TC6 | disabled | P3, P4, E3, E4 | individual |

Invariantes: el registro es la única fuente; `enabled: true` sin `reviewRef` no compila; un bloque `disabled` no tiene estado de
carga ni de resultado y no emite solicitudes; el selector de TC2 no existe para TC1.

## 2. Recursos, keys y filtros

```ts
type TaskGroup = "completed" | "not-completed";
type TaskStatusFilter = TaskGroup | "all";

type ResourceId =
  | { r: "tasks-summary"; status: "all" | TaskGroup }       // TC1 usa "all"; TC2 usa TaskGroup
  | { r: "tasks-by-status"; status: TaskStatusFilter }      // TC3
  | { r: "challenges-summary" };                            // TC4–TC6

// key canónica = `${r}?status=${status}` o `challenges-summary`; scope de sesión aparte
type ScopedKey = `${generation}:${adminId}:${timezone}|${canonicalKey}`;
```

Filtros de UI (`filters` en el estado del dashboard): `tc2: TaskGroup` (default `completed`) y `tc3: TaskStatusFilter` (default `all`).
Siempre válidos; sin borrador. Cada uno afecta solo a su bloque.

## 3. Payloads crudos y resultados adaptados

Entrada siempre `unknown`. Los campos crudos solo existen dentro de cada adapter.

| Bloque | Campos leídos | Resultado adaptado (`TcResult`) |
|---|---|---|
| TC1 | `avg_tasks_per_user` | `{ metric: "TC1", avgTasksPerUser: number \| null }` |
| TC2 | `avg_completed_tasks_per_user`, `status_filter` | `{ metric: "TC2", group: TaskGroup, avgGroupTasksPerUser: number \| null }` |
| TC3 | `status_filter`, `items[{status, count}]` | `{ metric: "TC3", filter: TaskStatusFilter, rows: StatusRow[] }` |
| TC4 | `total_challenges` | `{ metric: "TC4", totalChallenges: number }` |
| TC5 | `avg_challenges_per_user` | `{ metric: "TC5", avgChallengesPerUser: number \| null }` |
| TC6 | `avg_completed_challenges_per_user` | `{ metric: "TC6", avgCompletedChallengesPerUser: number \| null }` |

```ts
type StatusRow = {
  sourceIndex: number;         // posición recibida
  raw: string | null;          // valor de la API, sin transformar
  label: string;               // rótulo visible ("Completada", "Pendiente", crudo o "No informado")
  count: number;               // entero >= 0
};
```

Reglas de validación (cada proyección es independiente):

- Conteo: entero seguro `>= 0`; sin strings. Promedio: número finito `>= 0` o string `/^\d+(\.\d+)?$/` normalizada; `null` válido; otro tipo, negativo,
  `NaN`, ausente: inválido. Nunca se convierte a 0.
- TC2: `status_filter` presente e igual al solicitado, si no `invalidResponse`. El eco no se valida en TC1.
- TC3: `status_filter` igual al solicitado; `items` array (vacío válido); cada ítem objeto con `status: string | null` y `count` entero. Un ítem inválido invalida todo TC3
  (no se muestran filas parciales). No se agrupan estados con igual etiqueta.
- TC4: `total_challenges` entero. `TC4 = 0` es válido y se muestra "0" (no "Sin datos").
- Los campos no leídos (por ejemplo `avg_*` en el recurso de TC4) no se validan ni se muestran mientras su bloque esté `disabled`.

Orden de `rows` (FR-011): `completed`, `pending`, resto por nombre ascendente (desempate `sourceIndex`), `null` al final. Función pura `sortStatusRows`.

## 4. Estado de bloque (reutiliza `BlockView` de 002)

```ts
type TcBlockView =
  | { kind: "unavailable"; gates: readonly GateId[]; message: string }        // disabled: sin consulta
  | { kind: "loading" }
  | { kind: "ready"; result: TcResult; consultedAt: number; stale?: { reason: "network" | "server" } }   // + valor null => texto "Sin datos para calcular el promedio"
  | { kind: "empty"; consultedAt: number }                                   // solo TC3: items []
  | { kind: "error"; error: "network" | "server" | "forbidden" | "client"; retryable: true }  // client: 4xx distinto de 401/403
  | { kind: "invalidResponse"; retryable: true };
```

Reglas:

- `ready` con promedio `null` se muestra "Sin datos para calcular el promedio" con hora de consulta (distinto de `unavailable`, FR-014/FR-032).
- `stale` solo si falló red/5xx para la **misma key** y hay éxito previo; conserva `consultedAt` anterior. `invalidResponse` y 4xx jamás conservan datos (FR-035).
- `forbidden` no cierra sesión; 401 vigente lo maneja 001; respuestas con `generation`/`requestId` viejo se descartan.
- Mensajes sin detalle interno (sin nombres de campo, SQL, ETL, códigos, URL).

## 5. Transiciones por bloque habilitado

```mermaid
stateDiagram-v2
  [*] --> loading: ensureLoaded(key)
  loading --> ready: respuesta vigente válida
  loading --> empty: items [] (TC3)
  loading --> invalidResponse: campo del bloque inválido
  loading --> error: red / 5xx / 403
  ready --> loading: Actualizar / filtro nuevo (key sin éxito)
  ready --> ready: filtro vuelve a key con éxito en memoria
  error --> loading: Reintentar
  invalidResponse --> loading: Reintentar
  ready --> [*]: logout / expiración / cambio de admin (todo se vacía)
```

`ready` con `stale` se mantiene hasta que otro intento tenga éxito. Una respuesta cuyo `scope`, `key` o `requestId` ya no sea el vigente nunca cambia estado.

## 6. Memoria

`results: Map<ScopedKey, { payloadViews per block, consultedAt }>` en el estado de 002. Se vacía y se abortan las solicitudes al cambiar `generation`.
Claves `tasks-summary?status=*` guardan el recurso, no una vista única; la proyección se calcula al leer. Sin TTL en cliente: el servidor cachea 600 s.

## 7. Identidad de solicitud

`RequestIdentity { scope, resourceKey, requestId }` con una sola solicitud vigente por `resourceKey`. Los bloques suscriptores se listan en el recurso; la
respuesta se proyecta una vez por suscriptor habilitado. Solicitudes en vuelo con el mismo `resourceKey` se comparten.
