# Research: 003-analiticas-tareas-competencias

**Fecha**: 2026-10-13. Fase 0 de `/speckit.plan`. Decisiones técnicas de diseño; no certifican
implementación, ratificación de la constitution ni cierre de contratos externos.

## R1. Base reutilizada y estado real del repositorio

**Decisión**: 003 se monta sobre 001 (sesión, cliente HTTP, roles, rutas) y 002 (coordinador,
reducer, bloques, dashboard). No agrega dependencias de runtime. Sin gráficos de terceros: barras
HTML/CSS + `DataTable` accesible, como 002 R3.

**Razón / evidencia revisada**:

- `FrontAdmin/` no contiene `package.json`, `tsconfig`, `vite.config` ni `.tsx`: 001 y 002 existen solo como diseño.
  Toda interfaz citada de ellos es **diseñada, no implementada**; el plan fija el contrato de integración
  (`contracts/shared-changes.md`) y no asume nombres de archivo definitivos.
- Interfaces de 001 usadas sin cambios: `AuthenticatedSessionSnapshot` (`generation`, `adminId`, `timezone`,
  `rol`, `sessionAbortSignal`), `requestProtected(path, {query?, signal, expectedGeneration})` con `query`
  tipado `Record<string, string | number>` (suficiente: solo se envía `status`), `ApiError.kind`, rutas
  protegidas, Admin y SUPERADMIN por igual.
- Interfaces de 002 usadas con cambios mínimos: `MetricId`, `QuerySelection`, `BlockView`, coordinador por
  scope, `availability.ts`, `DataTable`, `HorizontalBarChart`, formateadores. Los cambios se listan en
  `contracts/shared-changes.md` y **pertenecen a 002**; este plan no edita sus documentos.

**Alternativas**: sección en ruta propia (duplica sesión, scope y "Actualizar"; contradice FR-001); copiar
el coordinador (viola constitution, duplicación de reglas de carrera).

## R2. Habilitación por métrica cerrada por defecto

**Decisión**: `availability` es un registro explícito por `TcMetricId`. Solo TC3 nace `enabled`. TC1, TC2, TC4,
TC5 y TC6 nacen `disabled` con `gates` (ids de pendientes) y texto de motivo. Un bloque se habilita por un
cambio de código revisado que cumple **todo** lo siguiente: (1) cada gate cerrado con evidencia enlazada,
(2) contrato actualizado con revisión fechada, (3) prueba de contrato contra la API real del dataset de
referencia, (4) prueba de que el bloque ya no es "no disponible". El tipo exige `reviewRef` no nulo cuando
`enabled: true` (unión discriminada), así que no se habilita "por accidente".

**Razón**: FR-017 y constitution V. La presencia de un campo numérico (por ejemplo `avg_tasks_per_user` hoy
devuelve un número con denominador previo a P3) no demuestra el significado. Un bloque `disabled` **no** llama
a `requestProtected`, no muestra cero, no muestra "Sin datos" y no ofrece "Reintentar".

**Alternativas**: variable de entorno o flag remoto (puede activarse sin evidencia; FR-017 pide constante
versionada); detectar el cambio por la forma de la respuesta (prohibido por la spec).

**Estado de gates observado en el repositorio (2026-10-13)**: ver tabla de dependencias en `plan.md`. Los cambios
locales de P1/P3 en `APIAdmin/FastApi/service` **no cuentan como evidencia de cierre**: sin tests ejecutados, sin
revisión, sin contrato actualizado.

## R3. Una consulta por recurso, proyecciones por bloque

**Decisión**: la unidad de consulta es el **recurso** (`endpoint + parámetros canónicos`), no el bloque.

| Recurso (key canónica) | Bloques que lo proyectan |
|---|---|
| `tasks-summary?status=all` | TC1 |
| `tasks-summary?status=completed` / `not-completed` | TC2 |
| `tasks-by-status?status=all` / `completed` / `not-completed` | TC3 |
| `challenges-summary` (sin parámetros) | TC4, TC5, TC6 |

Cada bloque habilitado valida **solo sus campos** (proyección). Un recurso compartido (hoy solo `challenges-summary`)
se solicita una vez aunque lo usen varios bloques; si hay varias suscripciones o StrictMode, `ensureLoaded` es
idempotente.

- Fallo HTTP del recurso (red, 5xx, 401/403, 422) → todos los bloques habilitados que lo proyectan reciben el mismo
  error; 401/403 siguen la política de 001 (no son un estado de bloque).
- Campo inválido → solo el bloque propietario pasa a `invalidResponse`; los demás proyectan su campo válido.
- Bloques `disabled` no cuentan como suscriptores y sus campos no se validan ni se muestran.

**TC1 se consulta con `status=all` propio** y no reutiliza la respuesta de TC2: así TC1 no cambia al mover el filtro de TC2
(A7, FR-015) ni depende de que TC2 pida un estado concreto; la API ya calcula `avg_tasks_per_user` sin considerar el estado,
pero el contrato no obliga a que siga así. Costo: una solicitud adicional al mismo endpoint (ya cacheado en servidor, TTL 600 s).
No hay solicitudes idénticas duplicadas.

**Reintentar** (FR-034) en un bloque con recurso compartido repite **el recurso una vez**; su respuesta válida alimenta a las
proyecciones habilitadas del recurso con el mismo `consultedAt`. Precisión propuesta a FR-034, a confirmar por el usuario:
"repite la consulta de ese bloque; si la comparte, se repite una sola vez y actualiza a los bloques que la comparten".
Mientras TC5/TC6 estén `disabled`, esto no es observable (TC4 es el único suscriptor).

**Alternativas**: coordinador por bloque (duplicaría la solicitud de `challenges-summary` tres veces al habilitarse);
TC1 desde la respuesta de TC2 (acoplamiento y falla compartida); biblioteca de server state (descartada en 002 R4).

## R4. Aislar el doble significado de `avg_completed_tasks_per_user`

**Decisión**: el nombre del campo crudo vive **solo** en `tasks/summary.adapter`. El adapter lee `status_filter` (eco) y emite
un resultado discriminado:

```
{ kind: "groupAverage", group: "completed" | "notCompleted", value: number | null }
```

Nombres internos: `avgTasksPerUser` (TC1) y `avgGroupTasksPerUser` + `group` (TC2). Prohibido exportar ni usar fuera del adapter
`avg_completed_tasks_per_user`. Títulos (FR-016): "Promedio de tareas completadas por usuario" / "Promedio de tareas no completadas por usuario" según `group`,
nunca el nombre del campo. El eco `status_filter` debe coincidir con el solicitado (`completed`/`not-completed`); si falta o difiere,
TC2 es `invalidResponse` (TC1 no depende del eco y no se invalida por él).

**Razón**: el backend usa un solo campo para dos semánticas (`contrato-apiadmin.md`, diferencias detectadas). Un renombrado en el
componente reintroduciría la confusión.

## R5. Política numérica (strings numéricos)

**Decisión**:

| Tipo | Regla |
|---|---|
| Conteo (`count` de TC3, `total_challenges` de TC4) | `typeof number`, `Number.isSafeInteger`, `>= 0`. `4.0` válido; `4.5`, negativo, no finito, string, booleano, ausente: inválido. **Sin** normalización de strings |
| Promedio (TC1, TC2, TC5, TC6) | `number` finito `>= 0`, o string que cumple `/^\d+(\.\d+)?$/` convertida con `Number`; `null` válido (ausencia de dato, nunca 0). Cualquier otro: inválido |

**Razón**: contrato compartido §9.1 documenta `Decimal → string` en cache hit y declara que el adapter aplica la normalización a todo
campo numérico. El borde de la spec 003 ("Promedios recibidos como texto numérico") la admite solo para promedios y los conteos son
`COUNT(*)` enteros; FR-033 dice "números recibidos como texto" sin distinguir. Se adopta la lectura restrictiva (solo promedios);
confirmación del usuario en `plan.md` (PA-2).
Los promedios de 003 tienen `response_model` con `float`, así que hoy llegan como número; la normalización es defensa admitida por
contrato, no un comportamiento observado, y se cubre con un test que **simula** el string. 002 R6 prohíbe coerción en sus métricas
(su contrato las declara con otro criterio); por eso el normalizador es una **opción por campo** (`allowNumericString`) en las
utilidades compartidas, no un cambio global (cambio S5).

**Alternativas**: coerción global (altera 002 y puede ocultar errores); estricto total (contradice §9.1 y FR-033).

## R6. TC3: estados y orden estable

**Decisión**: el adapter conserva el valor crudo `status` (texto o `null`) y la posición recibida. Presentación:

- Etiquetas (FR-010; E1 no bloquea): `completed` → "Completada", `pending` → "Pendiente", `null` → "No informado"; cualquier otro valor
  se muestra tal como llega, sin traducir (el fixture de tests usa `in_progress` solo como ejemplo). La tabla vive en `status-labels.ts`
  y se amplía solo cuando E1 documente la lista cerrada en el contrato §7.
- Orden (FR-011): "Completada", "Pendiente", los demás por nombre ascendente (`localeCompare("es-AR")` sobre el valor crudo, desempate por
  `sourceIndex`) y `null` al final. No se ordena por conteo (cambiaría al filtrar y rompería la comparación visual).
- Una fila por estado recibido; dos estados distintos con el mismo rótulo visible no se agrupan (se desambiguan por posición).
- Estado vacío `""` o solo espacios: ver Punto abierto PA-1 en `plan.md`.
- `items: []` es estado vacío con el mensaje del filtro vigente (FR-020), sin barras ni ceros. Un conteo `0` recibido conserva su fila.

**Razón**: el endpoint no tiene `ORDER BY` ni `response_model`; sin orden fijo, el orden entre cargas sería arbitrario y el contenido
de cache puede cambiar el orden. **Alternativa**: confiar en el orden de la API (no garantizado).

## R7. Filtros independientes de TC2 y TC3

**Decisión**: controles `select`/grupo de opciones nativos con valores cerrados (`all|completed|not-completed` para TC3;
`completed|not-completed` para TC2, FR-017 sin opción "todas"). Cualquier selección es válida: no hay borrador ni botón "Consultar";
se aplica al elegir. Cada filtro tiene su propia key y su propio `requestId`; cambiar uno no cancela ni refresca otros bloques.
Al cambiar, el resultado anterior de **otra key** no se muestra (estado `loading`); si la misma key ya tiene un éxito en memoria,
se muestra como en 002 mientras se vuelve a consultar solo si el usuario pide "Actualizar"/"Reintentar" (no hay polling ni TTL cliente).
Valor por defecto: TC2 `completed`, TC3 `all`. Los filtros se pierden al recargar, logout o cambio de administrador (FR-040).

**Alternativa**: filtro común a TC2/TC3 (descartado por el usuario; aclaración registrada en la spec).

## R8. Política de datos viejos, errores y limpieza

**Decisión** (reutiliza 002 R5; sin cambios de política):

- Éxito en memoria por `scope + resourceKey` (incluye `null` y serie vacía) con `consultedAt` tomado tras validar una respuesta vigente.
- Falla de red/5xx con éxito previo de **la misma key** → se conserva el dato con aviso "desactualizado" y hora de su consulta. Falla de otra
  key o primera consulta → error del bloque sin datos viejos. `invalidResponse` nunca conserva ni muestra datos de la key.
- Respuesta viejo-filtro o vieja-generación: se descarta por `scope + key + requestId`.
- Logout, expiración, 401 vigente, cambio de `adminId`/`timezone`/generación: abortar consultas pendientes y vaciar resultados de **todos** los bloques.
- Solo memoria: sin `sessionStorage`/`localStorage`/IndexedDB para analíticas.

## R9. Formato

**Decisión**: `Intl.NumberFormat("es-AR")`. Conteos enteros con separador de miles. Promedios con hasta 2 decimales sin ceros finales
innecesarios ("0,6"; "0,33"). Valor `0 < v < 0.01` se muestra "Menos de 0,01". `0` exacto se muestra "0". Unidades (FR-038, FR-040): "tareas",
"tareas por usuario", "competencias", "competencias por usuario", "desafíos completados por usuario", con concordancia: singular solo con el
entero 1; plural con 0, decimales y "Menos de 0,01". Alcance visible: "Todo el historial disponible". `null` de promedio → "Sin datos para
calcular el promedio" en bloque habilitado; TC4 = 0 → "Todavía no hay competencias". `consultedAt` con el formatter de 002 (DD/MM/AAAA HH:MM).

**Cambio compartido**: `formatAverage` de 002 usa hasta un decimal; se necesita parámetro `maxFractionDigits` y regla "Menos de 0,01" (S5).
**Ejemplos de verificación** (de la spec): 5 usuarios, 3 tareas totales → `0,6`; 0,004 → "Menos de 0,01"; 2,0 conteo → "2".

## R10. Accesibilidad y responsive

**Decisión**: `HorizontalBarChart` de 002 con los datos de TC3 y `DataTable` equivalente siempre visible (no solo para lectores de pantalla);
barras decorativas ocultas del árbol accesible; estados anunciados con `role="status"`/`aria-live="polite"` sin repetir la lectura al
reaccionar a cambios de otro bloque; filtros con etiqueta asociada y operables por teclado; 320 px sin desplazamiento horizontal de página
(tabla con envoltura o contenedor con `tabindex="0"` y nombre accesible solo si desborda); contraste con tokens crema/azul oscuro/azul claro.

## R11. Verificación

**Decisión**: Vitest + RTL + user-event + MSW (heredados de 001, bajo G-TEST), `vitest-axe`. Dos niveles separados:
(a) **mock** (MSW): adapters, estado, UI; (b) **integración contra APIAdmin real** (marcada, no corre en CI sin entorno): contrato de
`/tasks/by-status`, CORS real, y evidencias de habilitación. Una prueba con mock no sustituye evidencia de gate. Matriz de trazabilidad
en `plan.md`.

## R12. Dependencias externas y qué se registra

Pendientes P1, P3, P4, P9, E1–E4 se tratan como **condiciones**: solo se registran, no se modifican en este paso. Ver `plan.md`
("Dependencias externas") y `contracts/analytics-api.md` ("Condiciones de habilitación").
