# Data Model (cliente): 002-analiticas-actividad

**Fecha**: 2026-10-13. **Área**: C — Notificaciones + Admin.
Diseño de Fase 1, basado en [research.md](./research.md). Describe tipos, invariantes y
transiciones previstos; no hay tablas nuevas, implementación ni datos persistidos de analíticas.

## 1. Alcance y propietarios del estado

001 es dueño de autenticación, perfil, generación de sesión, credencial, vencimiento y cliente
HTTP. 002 consume su snapshot autenticado y nunca mantiene otro token. El contrato mínimo está
en [session-integration.md](./contracts/session-integration.md).

`AnalyticsProvider` comparte el estado del dashboard mediante Context y un reducer puro.
El coordinador de `queries.ts` mantiene las solicitudes en vuelo en una referencia del mismo
ciclo de sesión, fuera del reducer. Se monta dentro del área protegida, por encima de las
páginas privadas: desmontar una tarjeta no termina la sesión ni destruye las consultas.

| Entidad | Propietario | Duración |
|---|---|---|
| Sesión autenticada y `sessionAbortSignal` | SessionProvider/cliente de 001 | Generación de sesión |
| Selección, resultado visible y errores de bloque | Reducer/AnalyticsProvider de 002 | Sesión abierta |
| Último éxito por bloque y filtro | AnalyticsProvider de 002 | Sesión abierta, solo memoria |
| Promise, AbortController y registro en vuelo | Coordinador de 002 | Solicitud, dentro de su sesión |
| Etiquetas, barras y tabla equivalente | Componentes de presentación | Render actual |

`src/analytics/types.ts` expresa los tipos; `adapters.ts` valida respuestas `unknown`;
`filters.ts` valida calendarios/edades; `query-keys.ts` produce claves canónicas;
`reducer.ts` aplica transiciones; `availability.ts` registra bloqueos;
`formatters.ts` formatea sin recalcular las métricas.

## 2. Identidad de sesión y de consulta

Tipos declarativos, no implementación:

```ts
type MetricId = "M1" | "M2" | "M3" | "M4" | "M5";
type SessionScope = {
  generation: number;
  adminId: number;
  timezone: string; // IANA guardada en el login de 001
};
type QueryKey = string; // creada solo desde una selección validada
type RequestIdentity = {
  scope: SessionScope;
  metricId: MetricId;
  queryKey: QueryKey;
  requestId: number; // monotónico dentro del bloque y de este scope
};
```

El scope completo es `generation + adminId + timezone`: incluso un nuevo login de la misma
cuenta tiene otra generación. La clave de filtro vive dentro de ese scope y nunca incluye el
token. Ejemplos canónicos:

| Selección | QueryKey de ejemplo |
|---|---|
| M1 sin filtros | `M1` |
| M2 total | `M2:total` |
| M2 día | `M2:day:2026-10-13` |
| M2 semana ISO | `M2:week:2026-42` |
| M2 mes | `M2:month:2026-10` |
| M3 rango, cuando se habilite | `M3:age:10:15` |
| M4 sin filtros | `M4` |
| M5 período, cuando se habilite | `M5:last_month` |

M5 hereda la zona del scope; por tanto la misma clave de período en dos zonas pertenece a
almacenes diferentes. No existe un almacén global sin scope ni sincronización entre pestañas.

Una respuesta o un error se acepta solo si coinciden **scope, queryKey y requestId** con la
solicitud vigente. Un aborto o una discrepancia no modifica vista, último éxito ni timestamp.
El cliente de 001 también compara la generación antes de procesar un 401: el error de una
sesión anterior no puede cerrar la nueva.

## 3. Borradores y selecciones válidas

```ts
type ActivePeriod = "day" | "week" | "month" | "total";
type RegistrationPeriod =
  | "last_week" | "last_month" | "last_3_months" | "last_year" | "all";

type ActiveFilter =
  | { period: "total" }
  | { period: "day"; periodKey: string }   // YYYY-MM-DD validado
  | { period: "week"; periodKey: string }  // año ISO + semana, p. ej. "2026-40" (patrón SQL IYYY-IW), sin W
  | { period: "month"; periodKey: string }; // YYYY-MM validado

type AgeRange = { minAge: number; maxAge: number };
type QuerySelection =
  | { metricId: "M1" }
  | { metricId: "M2"; filter: ActiveFilter }
  | { metricId: "M3"; filter: AgeRange }
  | { metricId: "M4" }
  | { metricId: "M5"; filter: { period: RegistrationPeriod } };

type DraftFilter =
  | { metricId: "M1" | "M4" }
  | { metricId: "M2"; period: ActivePeriod;
      day: string; weekAnchorDay: string; month: string }
  | { metricId: "M3"; minAge: string; maxAge: string }
  | { metricId: "M5"; period: RegistrationPeriod | null };

type FilterValidation =
  | { valid: true }
  | { valid: false; message: string; field: string };
```

Los strings de `QuerySelection` son resultados de validación de `filters.ts`, no entrada libre
del usuario. El borrador permite valores vacíos/incompletos y no es una consulta válida.

| Bloque | Inicialización y validación |
|---|---|
| M1/M4 | Sin filtros ni controles de filtro |
| M2 | Selección inicial `total`, sin `period_key`; día, semana y mes se inicializan al período actual del navegador |
| M3 | Bloqueado; atajos 10–15/16–20 y campos enteros 0–120 solo se vuelven operables al habilitarlo |
| M5 | Bloqueado; período previsto `all`, selector no operable mientras siga bloqueado |

Para M2, un control de fecha elige el día que determina una semana ISO de lunes a domingo;
no se depende de `input type=week`. El año ISO puede diferir del calendario:
`2027-01-01 → 2026-53`. Solo se admiten fechas, meses y semanas reales; los períodos futuros
se rechazan según el día local del navegador. Día/semana/mes en curso llevan su aviso de
posible información incompleta. No se convierten las fechas de actividad del teléfono a la
zona del administrador.

En los filtros autoaplicados M2/M5 se valida el borrador y se obtiene su **clave canónica antes
de decidir un aborto**. Cambiar un control no necesariamente cambia la consulta: dos días
distintos de la misma semana ISO producen la misma clave. Si el borrador anterior era válido
y la clave sigue siendo la selección aplicada vigente, se conserva la solicitud o resultado
actual, sin aborto, incremento de requestId ni consulta nueva.

Una clave distinta o un borrador inválido sí invalida/aborta la solicitud anterior. Si es
inválido, no se consulta: puede seguir visible el último éxito ya recibido, con su período
anterior y el rótulo explícito de resultado anterior (US2.5). Una respuesta aún en vuelo de ese
período anterior no se acepta después de invalidar el borrador. Al recuperar un borrador válido
tras esa invalidación se inicia una consulta, **aunque su clave coincida con la última selección
aplicada**: aquella solicitud pudo ser cancelada y no se puede dejar el bloque cargando sin
trabajo vigente. Tampoco se revive una respuesta antigua de esa clave.

Una selección nueva válida elimina la presentación del resultado anterior mientras carga.
Si la nueva consulta falla, nunca toma el éxito de otra clave. Los otros bloques conservan
sus filtros y su estado. No hay filtro global.

M2 aplica automáticamente una selección completa válida: cambiar el tipo de período usa el
actual, y completar el control de día/semana/mes la aplica. M5 también aplica automáticamente
un período válido cuando se habilite. Para M3 futuro, los atajos aplican el rango; los campos
personalizados son un borrador y se aplican con `Consultar` tras validarse. Un rango distinto
del aplicado, o inválido/incompleto, cancela la solicitud anterior y queda pendiente de aplicación.
Un cambio de representación que conserva un rango válido aplicado y vigente no cancela por sí
solo. Si ya se canceló la consulta, volver a completar el rango anterior sigue requiriendo
aplicarlo. Un borrador completo válido pendiente pasa a `pendingFilter`, con `activeRequest=null`
y resultado anterior ya rotulado si existe; si no, sin resultado. Nunca conserva el `loading`
de la petición cancelada. Si está incompleto o inválido usa `invalidFilter`, no `pendingFilter`.
`Actualizar` y `Reintentar` con un
borrador M3 válido pendiente aplican ese rango como `Consultar`, usando los filtros actuales;
si es inválido lo omiten. No consultan el rango anterior presentándolo como el nuevo.
Una selección aplicada nueva vuelve a consultar incluso si su clave ya tiene un éxito guardado.

## 4. Respuestas y resultados adaptados

La entrada de HTTP es `unknown`. Los adaptadores manuales la convierten en estos resultados
normalizados únicamente después de comprobar su contrato:

```ts
type MetricPayload =
  | { metricId: "M1"; totalUsers: number }
  | { metricId: "M2"; activeUsers: number; filter: ActiveFilter }
  | { metricId: "M3"; avgMinutes: number | null; filter: AgeRange }
  | { metricId: "M4"; items: readonly {
      sourceIndex: number; label: string; avgMinutes: number
    }[] }
  | { metricId: "M5"; period: RegistrationPeriod;
      items: readonly { month: string; users: number }[] };

type SuccessOutcome = "value" | "noData" | "empty";
type SuccessSnapshot = {
  scope: SessionScope;
  queryKey: QueryKey;
  selection: QuerySelection;
  payload: MetricPayload;
  outcome: SuccessOutcome;
  consultedAt: number; // epoch ms al recibir y validar respuesta vigente
};
```

| Bloque | Validación principal | Resultado y unidad |
|---|---|---|
| M1 | `total_users` presente, number, entero seguro ≥ 0 | Indicador, usuarios; 0 es `value` |
| M2 | `active_users` entero seguro ≥ 0; para períodos distintos de total, `period` y `period_key` coinciden con la solicitud | Indicador, usuarios, con selección normalizada; total no exige los campos de período ausentes en su respuesta |
| M3 | `age_range` coincide con `min_age-max_age`; `avg_minutes` es number finito ≥ 0 o null | `value` o `noData`; min por usuario por día, todo el historial |
| M4 | `labels`/`values` arrays de igual longitud; labels string; values number finito ≥ 0 | `value` o `empty`; min por día de uso de cada app, todo el historial |
| M5 | `period` coincide; arrays de igual longitud; meses calendario YYYY-MM; conteos enteros seguros ≥ 0 | `value` o `empty`; usuarios por mes de alta |

M3/M5 son modelos para el contrato futuro; no autorizan consultar las métricas bloqueadas.
No se acepta coerción de strings, `null` ni campos faltantes a cero. `4.0` es un entero válido
en JSON/JavaScript; `4.5` no es un conteo. Una forma inválida genera `ApiError.kind=invalidResponse`.
La normalización de errores `detail` string/lista pertenece al cliente compartido, no al reducer.

M4 conserva el orden recibido y todas las posiciones, incluidas etiquetas repetidas;
`sourceIndex` es identidad de presentación, no `package_name` inventado. El literal `sin dato`
se presenta como `No informado`. No se calculan porcentajes; el contrato devuelve
`percentages: null`. La tabla y las barras usan los mismos valores.

M5 ordena los meses recibidos cronológicamente y no agrega meses con cero. Formatea cada mes
desde su clave calendario sin reconvertirlo de zona. Su eventual revisión de contrato deberá
declarar si el bucket sigue siendo UTC para mostrar la aclaración correspondiente. Los límites
reales están en la spec FR-033 (acotados: corte inclusivo en hoy 00:00 local; `all`: sin
límites, incluye hoy); C-M5 solo confirma si esa regla es la deseada (research R8). El modelo
no decide qué usuarios deben entrar en el conteo.

## 5. Estado visual y memoria de éxitos

```ts
type BlockView =
  | { status: "unavailable"; reason: "P2" | "P7" }
  | { status: "idle"; selection: QuerySelection }
  | { status: "loading"; selection: QuerySelection }
  | { status: "ready"; result: SuccessSnapshot }
  | { status: "stale"; result: SuccessSnapshot; errorKind: "network" }
  | { status: "error"; selection: QuerySelection;
      errorKind: "network" | "server" | "forbidden" | "validation"
        | "invalidResponse" | "notFound" }
  | { status: "invalidFilter"; retainedPrevious: SuccessSnapshot | null }
  | { status: "pendingFilter"; retainedPrevious: SuccessSnapshot | null };

type BlockState = {
  metricId: MetricId;
  draftFilter: DraftFilter;
  validation: FilterValidation;
  appliedSelection: QuerySelection | null;
  activeRequest: RequestIdentity | null;
  lastPresentedSuccess: SuccessSnapshot | null;
  view: BlockView;
};
type DashboardState = {
  scope: SessionScope;
  blocks: Record<MetricId, BlockState>;
  successfulByKey: Readonly<Record<QueryKey, SuccessSnapshot>>;
};
```

`idle` es únicamente la inicialización interna previa a la primera carga. `ready` + `outcome`
distingue valor, sin datos y vacío. `invalidFilter` es el estado de formulario cuando no hay
una selección consultable; `pendingFilter` identifica un rango M3 completo pero pendiente de
aplicación. `retainedPrevious` se permite solo en esos dos estados, con el rótulo explícito
del período/rango anterior. Es diferente de `stale`, que solo contiene un éxito del
**mismo scope y misma clave** que falló
por red; también puede conservar correctamente un `null` o una serie vacía.

El mapa reemplaza solo el último éxito de una clave. Conserva los resultados de otros filtros
para la misma sesión, pero no los muestra como fallback de un filtro distinto. 5xx, 403,
422 y respuesta inválida muestran error; un éxito previo puede seguir guardado internamente,
pero no se presenta como respuesta correcta a ese error. 401, vencimiento y logout eliminan
todo el estado por el contrato de sesión.

Las Promises y AbortControllers no forman parte de `DashboardState` ni del reducer. No se
escribe este estado en `localStorage`, `sessionStorage`, IndexedDB, archivos ni URL. Recargar
crea un mapa vacío, aunque 001 restaure correctamente su credencial.

## 6. Coordinador y transiciones

El registro `inFlight` está separado del mapa de éxitos. Tiene como máximo una solicitud
vigente por bloque, con su identidad, Promise y controlador. Se registra sincrónicamente
antes de iniciar el trabajo asíncrono para que dos llamadas consecutivas compartan la misma
Promise en vez de abrir dos consultas iguales.
Solo se comparte una entrada cuyo scope/requestId sigue vigente y cuyo signal no fue abortado.
La invalidación la marca obsoleta sincrónicamente antes de buscar la siguiente consulta; una
Promise cancelada de la misma clave no evita crear el request de recuperación.

`ensureLoaded(metricId)` es idempotente: reutiliza el estado existente o la consulta vigente;
inicia solo el estado inicial pendiente de carga. Un ciclo subscribe/unsubscribe/subscribe
de una vista, incluido StrictMode, no aborta ni reinicia la consulta. No se oculta ese ciclo
con una bandera `didRun` de tarjeta. Aplicar una clave distinta, recuperar un filtro válido
tras invalidación, `Consultar`, `Reintentar` y `Actualizar` consultan aunque exista un éxito
guardado, salvo que esa misma clave ya tenga una solicitud vigente, en cuyo caso la comparten.
Editar un filtro autoaplicado válido conservando la misma clave vigente no es una nueva
consulta. No hay reintento automático,
polling, actualización por foco ni TTL de cliente.

| Evento | Condición/efecto en un bloque |
|---|---|
| `ENSURE_LOADED` | Si habilitado y aún inicial, consulta; si tiene estado o solicitud vigente, reutiliza |
| `DRAFT_INVALID` | Abort/invalidate del request anterior, `invalidFilter`, cero consultas; `retainedPrevious` solo contiene el último éxito ya recibido y rotulado |
| `AUTO_FILTER_UNCHANGED` | Valida antes de abortar; mismo key vigente y borrador previo válido: cambia solo representación del borrador, conserva requestId/solicitud/vista |
| `FILTER_APPLIED` / `AUTO_FILTER_RESTORED` | Clave distinta o recuperación tras invalidación, incluso mismo key aplicado: invalida anterior, inicia nueva identidad y pasa a `loading` |
| `CUSTOM_RANGE_PENDING` | M3 futuro válido distinto del aplicado, o revalidado tras cancelar: invalida anterior, `activeRequest=null`, `pendingFilter`, sin consulta hasta aplicar; éxito anterior rotulado o sin resultado, nunca `loading` |
| `REFRESH_BLOCK` / `RETRY_BLOCK` / `CONSULT_RANGE` | Valida filtros actuales; M3 pendiente válido se aplica antes de consultar; nuevo request o unión de misma solicitud vigente, nunca rango antiguo como nuevo |
| `QUERY_SUCCESS` | Si identidad vigente y payload ya validado por adaptador, guarda éxito/timestamp; pasa a `ready`, con outcome correspondiente |
| `QUERY_NETWORK_ERROR` | Si identidad vigente y éxito misma clave, `stale`; sin ese éxito, `error` |
| `QUERY_ERROR` | Si identidad vigente, `error` del bloque; no cambia la hora del último éxito |
| `QUERY_ABORTED` / identidad obsoleta | Ignora; ninguna escritura de payload ni timestamp |
| `SESSION_CLEARED` / scope distinto | Cancela todo, borra solicitudes, éxitos, selecciones y resultados antes de admitir el nuevo scope |

`Actualizar` despacha `REFRESH_BLOCK` para M1/M2/M4 en paralelo. No espera que todas terminen
para mostrar cada una. M3/M5 no participan. `Reintentar` afecta solo su bloque. Si un filtro
está incompleto o inválido, se muestra su error y ese bloque no emite consulta.
Cuando M3 se habilite, sus acciones `Actualizar`/`Reintentar` aplican primero el rango pendiente
válido; no lo omiten por estar pendiente ni reutilizan la selección anterior.

En un cambio válido A → B → A, cada solicitud nueva tiene otro requestId: volver a la misma
clave no vuelve vigente una respuesta vieja. Los errores tardíos también se descartan.
El `finally`/cleanup de una solicitud solo elimina su entrada de `inFlight` si el requestId
sigue siendo el de esa entrada; el fin tardío de A no puede borrar la nueva solicitud A.

Casos de verificación previstos, sin pruebas ejecutadas en este plan:

| Caso unitario/de integración | Resultado esperado |
|---|---|
| M2 semana, elegir 13/10/2026 y luego 14/10/2026 mientras carga, con reloj de prueba en 17/10/2026 | Ambos generan `2026-42`; un único request, mismo requestId, sin abortar la carga ni perder su respuesta |
| M2 semana, mismo cambio después de un éxito | Conserva resultado y consultedAt; no consulta de nuevo por cambiar solo el día que representa esa semana |
| M2 válido A → borrador inválido → válido con la misma clave A | Invalida el primer request; al restaurar A inicia uno nuevo, sale del error de formulario y nunca queda `loading` sin request; respuesta vieja ignorada |
| M3 futuro aplicado 10–15 → borrador completo 16–20 → Actualizar o Reintentar | Aplica y consulta 16–20 una vez; no consulta 10–15 ni presenta su resultado como el rango nuevo |
| M3 futuro cargando 10–15 → editar a borrador completo 16–20 sin Consultar | Cancela 10–15 y pasa a `pendingFilter` sin request; muestra solo éxito anterior rotulado si existe, o ningún resultado, nunca `loading` |
| M3 futuro borrador inválido → Actualizar o Reintentar | Cero consultas de ese bloque; conserva validación y solo un resultado anterior explícitamente rotulado, si existe |

## 7. Disponibilidad del contrato

La disponibilidad es configuración técnica estática de `availability.ts`, no un campo que
la API envíe ni un selector del administrador:

| Bloque | enabled inicial | Revisión que habilita contrato | Pendientes |
|---|---|---|---|
| M1/M2/M4 | true | Contrato actual observado | P9 no bloquea M2; Q6 conserva texto provisional |
| M3 | false | null | P2, fórmula FR-021 y evidencia real de 75 min |
| M5 | false | null | P7, dos zonas con caché caliente; C-M5 antes de habilitar |

Una configuración deshabilitada impone `unavailable`, controles no operables, sin valores
ni petición inicial, filtro, reintento o actualización. Tampoco se muestra un éxito previo
de esa métrica. Habilitar M3/M5 requiere un cambio deliberado con referencia de revisión
cerrada y evidencia; OpenAPI `info.version=1.0.0` no demuestra ese cierre.

## 8. Timestamps y formato

`consultedAt` se genera al recibir y validar una respuesta vigente, no al iniciarla ni al
leer el mapa de éxitos. Los éxitos cero/null/vacío también lo actualizan. Abortos, errores y
respuestas obsoletas nunca lo actualizan. Se presenta como
`Última consulta: DD/MM/AAAA HH:MM`, con fecha/hora local del navegador; el valor almacenado
es epoch ms, sin strings localizados en el modelo.
Para respetar el patrón exacto, `Intl.DateTimeFormat('es-AR').formatToParts` proporciona día,
mes, año, hora de 24 horas y minutos que el formatter ensambla explícitamente; no se depende
de la puntuación o separadores predeterminados de `format()`.

Las cantidades usan formato español `es-AR`; los promedios, hasta un decimal. El aviso fijo
es `Los datos se sincronizan desde la app cada 12 horas`. La hora de consulta no implica una
hora de sincronización y el modelo no guarda ni muestra TTL de caché del servidor.
