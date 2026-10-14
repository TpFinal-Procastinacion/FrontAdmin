# Data Model (estado del cliente): 004-analiticas-demografia

Estado solo en memoria del navegador. Nada se persiste. Los tipos completan los de 002 y 003 (generalizan `MetricId`/`TcMetricId` a un `BlockId`
y reutilizan `BlockView`, `ScopedKey`, `RequestIdentity`); los nombres de archivo son propuestos y se ajustan al árbol final de 002/003.

## 1. Identificadores y disponibilidad

```ts
type DemoBlockId = "DD1" | "DD2" | "DD3" | "DD4";
type DemoGateId = "P5" | "P10";                 // se suman a GateId de 003 (P3, P4, E2, E3, E4); P11/E5/E6 no bloquean

type Availability =                              // misma unión que 003 (TcAvailability), generalizada
  | { enabled: false; gates: readonly (GateId | DemoGateId)[]; pendingKind: "calc" | "model" | "individual" | "origin-data" | "backend-cache"; message: string }
  | { enabled: true;  reviewRef: string };       // evidencia obligatoria
```

| Id | Estado inicial | `gates` | `pendingKind` | Mensaje (si disabled) |
|---|---|---|---|---|
| DD1 | enabled | — | — | — |
| DD2 | enabled | — | — | — |
| DD3 | disabled (gobierna `country-global` y `country-filtered`) | P10 | backend-cache | "No disponible por ahora: la distribución por país está en revisión" |
| DD4 | disabled | P5 | origin-data | "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas" |

Invariantes: el registro es la única fuente; `enabled: true` sin `reviewRef` no compila; un bloque `disabled` no tiene estado de carga ni de
resultado, no emite solicitudes y no es suscriptor de ningún recurso; DD4 no tiene recurso ni adapter registrados (no hay endpoint de marca
en el contrato), por lo que ninguna ruta de código puede consultar `/devices`.

## 2. Recursos, keys y filtro

```ts
type DemoResourceId =
  | { r: "age-average" }                         // DD1
  | { r: "gender" }                              // DD2
  | { r: "country-global" }                      // DD3 (distribución y opciones del selector)
  | { r: "country-filtered"; country: string };  // DD3 (tarjeta del país), etiqueta exacta, sin normalizar

// key canónica: "age-average" | "gender" | "country" | `country?country=${encodeURIComponent(country)}`
type ScopedKey = `${generation}:${adminId}:${timezone}|${canonicalKey}`;   // como 002/003
```

Filtro de UI (`filters` del dashboard): `country: string | null` (`null` = "Todos los países", sin consulta filtrada). La selección es siempre una
cadena enviada tal cual; no hay borrador ni botón. Solo afecta al slot `country-filtered`. Se vacía con la sesión.

Slot de bloque: `{ block, activeKey, requestId }`. Cambiar la selección aborta la solicitud del slot, incrementa `requestId` y cambia `activeKey`.

## 3. Payloads crudos y resultados adaptados

Entrada siempre `unknown`. Los campos crudos existen solo dentro de cada adapter.

| Bloque | Campos leídos | Resultado adaptado |
|---|---|---|
| DD1 | `avg_age` | `{ metric: "DD1"; avgAge: number \| null }` |
| DD2 | `labels`, `values`, `percentages` | `{ metric: "DD2"; rows: DistRow[] }` |
| DD3 global | `labels`, `values`, `percentages` | `{ metric: "DD3"; view: "global"; rows: DistRow[]; options: CountryOption[] }` |
| DD3 país | `labels`, `values`, `percentages` | `{ metric: "DD3"; view: "selected"; country: string; found: false }` o `{ …; found: true; count: number; percentage: number }` |
| DD4 | — (sin contrato) | — |

```ts
type DistRow = {
  sourceIndex: number;      // posición recibida
  raw: string;              // etiqueta de la API, sin transformar ("sin dato" incluido)
  label: string;            // rótulo visible (equivalencias de §4)
  count: number;            // entero seguro >= 0
  percentage: number;       // número finito en [0, 100], tal como llega
};
type CountryOption = { raw: string };   // etiquetas seleccionables: excluye "sin dato" y vacías
```

Reglas de validación (cada proyección es independiente):

- **Conteo**: "entero seguro `>= 0`; sin strings" (`4.0` válido). **Porcentaje**: número finito en [0, 100], sin coerción de texto.
- **Promedio de edad**: `null` válido; número finito en [0, 120] o texto `/^\d+(\.\d+)?$/` cuyo número esté en [0, 120] (propuesta DP-1);
  cualquier otro valor, inválido. Nunca se convierte a 0 ni a "sin datos".
- **Distribución** (DD2, DD3 global): `labels` arreglo de textos; `values` y `percentages` de igual longitud. Un incumplimiento invalida todo el bloque.
  `labels: []` → vacío válido. Etiquetas repetidas: filas separadas.
- **Coherencia** (defensa adicional, propuesta DP-4): en DD2 y DD3 global, `|percentage − count ÷ Σcount × 100| ≤ 0,01` por fila; si no, inválida. No se exige Σ% = 100.
- **País filtrado** (defensa adicional, no resuelve P10): `labels.length ≤ 1`; si hay fila, `labels[0] === country` pedido y `percentages` presente en [0, 100]; `labels: []`
  → `found: false` (válido, no es error). Cualquier otra forma, inválida.
- Los campos no leídos no se validan ni se muestran; un bloque `disabled` no valida nada.

## 4. Presentación derivada (funciones puras, sin recalcular valores)

| Dominio | Regla |
|---|---|
| Género `labelFor` | `Hombre`/`Mujer`/`No binario` → igual; `sin dato` → "No informado u otra respuesta"; otra etiqueta → tal como llega |
| Género `sortGender` | tres categorías, otras por nombre, "No informado u otra respuesta" al final; sin filas en cero agregadas |
| País `labelFor` | `sin dato` → "No informado"; vacía o solo espacios → "Sin nombre"; otra → tal como llega |
| País `sortCountries` | cantidad descendente, nombre ascendente (`es-AR`), "No informado" al final |
| `countryOptions(rows)` | etiquetas de `rows` sin `sin dato` ni vacías, en el orden de `sortCountries`; la selección vigente se conserva aunque no figure |
| `percentRule(endpoint)` | `gender` → `twoDecimals`; `country` → `unconfirmed` (E6); ver research R7 |
| `formatPercentWithCount(count, pct, rule)` | cantidad 0 → "0 %"; cantidad > 0 y pct 0 → según regla; si no, hasta 2 decimales sin ceros finales, `es-AR` |

## 5. Estado de bloque (reutiliza `BlockView` de 002/003)

```ts
type DemoBlockView =
  | { kind: "unavailable"; gates: readonly DemoGateId[]; message: string }       // DD3, DD4 hoy: sin consulta
  | { kind: "loading" }
  | { kind: "ready"; result: DemoResult; consultedAt: number; stale?: { reason: "network" | "server" } }
  | { kind: "empty"; consultedAt: number }                                       // distribución con labels []
  | { kind: "error"; error: "network" | "server" | "forbidden" | "client"; retryable: true }
  | { kind: "invalidResponse"; retryable: true };
```

- `ready` con `avgAge: null` → "Sin datos para calcular la edad promedio" con hora de consulta (no es `unavailable`).
- `ready` con `found: false` → "Sin usuarios en [país]" y "0 usuarios — 0 %" (propuesta DP-3); no es `empty` ni error.
- `stale` solo si falló red/5xx para la **misma key** con éxito previo; conserva su `consultedAt`. `invalidResponse` y 4xx nunca conservan datos.
- `forbidden` no cierra sesión; 401 vigente lo maneja 001; las respuestas con `generation`/`requestId`/key viejos se descartan.
- Mensajes sin nombres de campo, endpoint, ETL, caché ni códigos (spec FR-039).

## 6. Transiciones

```mermaid
stateDiagram-v2
  [*] --> unavailable: bloque disabled (DD3, DD4)
  [*] --> loading: ensureLoaded(key)  (DD1, DD2; DD3 solo si enabled)
  loading --> ready: respuesta vigente válida
  loading --> empty: labels [] (distribución)
  loading --> invalidResponse: campo inválido
  loading --> error: red / 5xx / 403 / 4xx
  ready --> loading: Actualizar / país nuevo sin éxito en memoria
  ready --> ready: país vuelve a una key con éxito en memoria
  error --> loading: Reintentar
  invalidResponse --> loading: Reintentar
  ready --> [*]: logout / expiración / cambio de administrador (todo se vacía)
```

`ready` con `stale` se mantiene hasta que otro intento tenga éxito. Una respuesta cuyo scope, key o `requestId` ya no sea el vigente nunca cambia estado.

## 7. Memoria e identidad

`results: Map<ScopedKey, { view, consultedAt }>` en el estado de 002. Se vacía y se abortan solicitudes al cambiar `generation`. Una sola solicitud
vigente por `resourceKey`; en `country-filtered`, una por slot (la anterior se aborta al cambiar de país). Sin TTL en cliente: el servidor cachea
900 s (detalle interno, no se muestra). `consultedAt` es la hora de la consulta del panel, no la del ETL.

## 8. Solicitudes iniciales

Con la disponibilidad actual: 2 (`age-average`, `gender`). Con DD3 habilitada: 3 al cargar (se suma `country-global`) y 4 mientras haya un país elegido
(`country-filtered`). DD4: 0 hasta que exista contrato. Sin polling ni refetch automático.
