# Research: 004-analiticas-demografia

**Fecha**: 2026-10-14. Fase 0 de `/speckit-plan`. Decisiones técnicas de diseño; no certifican implementación, ratificación de la
constitution ni cierre de contratos externos. Las decisiones del usuario están en la spec ("Decisiones"); lo que sigue pendiente se
marca como **propuesta** y no se presenta como aprobado.

## R1. Base reutilizada y estado real del repositorio

**Decisión**: 004 se monta sobre 001 (sesión, cliente, rutas), 002 (coordinador, bloques, formato, tabla y barras) y 003 (disponibilidad por
métrica con `reviewRef`, recursos con suscriptores y registro de secciones). No agrega dependencias de runtime.

**Evidencia**: `FrontAdmin/` no tiene `package.json`, `tsconfig`, `vite.config` ni `.tsx`: 001, 002 y 003 existen solo como diseño. Las
interfaces citadas son **diseñadas, no implementadas** (001 `data-model.md` §6; 002 `plan.md` §1–§3 y `data-model.md`; 003 `data-model.md`
y `contracts/shared-changes.md`). El plan fija el contrato de integración y no asume nombres de archivo definitivos.

**Alternativas**: sección en ruta propia (duplica sesión y "Actualizar"; contradice spec FR-001); copiar el coordinador de 002/003 (duplica
reglas de carrera).

## R2. Estado real de las dependencias externas (verificado leyendo el código, no ejecutado)

| Punto | Verificación | Efecto |
|---|---|---|
| P10 caché de `/country` | `analytics_service.py`: clave `country:{country.lower() if country else 'global'}`; el loader usa el valor original. El SQL compara `country = :country` (exacto) | **Sigue vigente**. Datos cruzados posibles; DD3 bloqueada |
| P11 descarte por edad | `transformers.py`: `UserRecord.age = Field(ge=0, le=120)` y `_safe_validate` devuelve `None` si el modelo no valida | **Sigue vigente**. El usuario completo se descarta; población = usuarios sincronizados |
| P1 CORS | `main.py` registra `CORSMiddleware` solo si `cors_allow_origins` no está vacío; `config.py` por defecto `""`; ningún `.env`/`.env.example` de `APIAdmin/FastApi` lo define | **Sin cerrar**: CORS deshabilitado en la configuración observada |
| P5 marca | Búsqueda de `brand/marca/manufacturer` en `APIAdmin/FastApi/service/app`, `ETL_Admin/Analitycs/service/app` y `tablaGeneralAdmin.sql`: sin resultados. `device = model or platform` | **Sin cambio**. DD4 bloqueada |
| Redondeo de `%` | `users_by_gender` y `users_by_country` usan `ROUND(…, 2)`; el contrato lo documenta solo en A13 (E6 para A14) | Regla de "Menos de 0,01 %" confirmada solo para género |
| OpenAPI | `/age/average` sin `response_model` (esquema vacío); `LabelsValuesResponse` con `percentages` opcional | El adapter valida; P9 no bloquea |

Los cambios locales o intenciones no cuentan como evidencia de cierre. Ningún punto se declara resuelto por una prueba con mocks.

## R3. Una consulta por recurso; DD3 con dos recursos y una disponibilidad

**Decisión**: la unidad de consulta es el **recurso** (003 R3). En 004 no hay recursos compartidos entre bloques: DD1→`age-average`,
DD2→`gender`, DD3→`country-global` y `country-filtered?country=<etiqueta exacta>`. DD4 **no tiene recurso registrado**: sin contrato
no existe endpoint ni adapter, así que no hay forma de consultar `/devices` por construcción.

DD3 es una sola entrada de disponibilidad (gate P10) que gobierna ambos recursos: ambas consultas comparten el espacio de claves de caché
del servidor y ninguna se puede garantizar exacta (spec DP-7, **propuesta pendiente de confirmación**: puede relajarse solo para el global).

**Alternativas**: reutilizar `/devices` para DD4 con una lista de marcas (prohibido por spec FR-021); bloquear solo el filtro (relajación de DP-7,
no aprobada); recurso compartido global+filtrado (la respuesta filtrada no puede reconstruir el global ni viceversa, spec FR-016).

## R4. Edad promedio: tipo variable y rango

**Decisión**: `avg_age` entra como `unknown` y se clasifica en tres resultados (spec FR-007, contrato §9.1 alineado):

| Entrada | Resultado |
|---|---|
| `null` | `ready` con `avgAge: null` → "Sin datos para calcular la edad promedio" |
| número finito en [0, 120]; texto `/^\d+(\.\d+)?$/` cuyo número esté en [0, 120] | `ready` con el número |
| ausente, negativo, > 120, `NaN`, texto no numérico, booleano, objeto, arreglo | `invalidResponse` (nunca "Sin datos" ni 0) |

El rango 0–120 sale del ETL (`ge=0, le=120`); es la **propuesta DP-1**, pendiente de confirmación. La conversión de texto es una opción por
campo (`allowNumericString`, 003 S5), no un cambio global. `null` no distingue "sin usuarios" de "ninguno con edad": no se combina con otro
recurso para distinguirlos (FR-021 de 003 por analogía; spec FR-008).

## R5. Distribuciones: validación común y defensas

**Decisión**: un adapter genérico `readDistribution` (entrada `unknown`) exige `labels: string[]`, `values` de igual longitud con enteros
seguros ≥ 0 (`4.0` válido; texto, decimal, negativo o no finito inválido) y, cuando el contrato lo entrega, `percentages` de igual longitud con
números finitos en [0, 100], sin coerción de texto. Un incumplimiento invalida todo el bloque (sin filas parciales). `labels: []` es vacío
válido. Etiquetas repetidas se conservan como filas separadas por `sourceIndex`.

Verificaciones adicionales (**defensas, no garantías de exactitud**; propuesta DP-4):
- DD2 y país global: cada porcentaje debe coincidir con `value ÷ Σvalues × 100` dentro de ±0,01 (los valores suman los usuarios sincronizados). No se exige que sumen 100.
- Respuesta filtrada: como máximo una fila y etiqueta exactamente igual al país pedido; con fila, `percentages` presente y en [0, 100].

Estas comprobaciones **no resuelven P10**: una lista vacía o una fila ajena pueden coincidir con una respuesta legítima. Se documentan
como defensa adicional en código, contrato y pruebas.

**Alternativas**: validar contra el total de otra respuesta (prohibido: combinar respuestas); tolerar porcentajes ausentes (el contrato los
entrega para género y país).

## R6. Rótulos, orden y selector de país

**Decisión** (spec FR-010, FR-012, FR-014, FR-015; propuestas DP-2, DP-5, DP-6 salvo lo confirmado):
- Género: `Hombre`/`Mujer`/`No binario` tal cual; `sin dato` → "No informado u otra respuesta"; otra etiqueta tal como llega. Orden fijo: tres categorías, otras por nombre, "No informado u otra respuesta" al final. No se agregan categorías en cero.
- País: orden por cantidad descendente, desempate por nombre (`localeCompare("es-AR")`), "No informado" al final (el orden de la API no desempata). Una fila por país, sin "Otros"; etiqueta vacía o de espacios → "Sin nombre" (el valor no cambia).
- Selector (cuando DD3 se habilite): "Todos los países" + etiquetas de la distribución global, **excluyendo `sin dato` y etiquetas vacías**; sin texto libre. Una nota visible explica que no se puede filtrar por país no informado. Si la selección vigente deja de figurar, se conserva y su respuesta vacía se muestra como "Sin usuarios en [país]".

## R7. Porcentaje redondeado a cero

**Decisión** (confirmada por el usuario): la regla depende de lo que el **contrato** garantice por endpoint, no de la respuesta.

| Estado de la regla | Cantidad > 0 y % = 0 | Cantidad = 0 |
|---|---|---|
| `twoDecimals` (contrato confirma `ROUND(…, 2)`) | "Menos de 0,01 %" | "0 %" |
| `roundingCause` (se confirma que el redondeo es la causa, sin precisión) | "0 % por redondeo" | "0 %" |
| `unconfirmed` | "0 %" tal como llega | "0 %" |

Registro por endpoint: **género = `twoDecimals`** (contrato A13); **país = `unconfirmed`** hasta cerrar E6 (A14 no documenta el redondeo);
dispositivos sin porcentajes. Cambiar una regla es un cambio de código con la revisión de contrato como `reviewRef`. No se inventa el umbral.

## R8. Identidad de solicitud, filtro de país y memoria

**Decisión** (reutiliza 002 R4/R5 y 003 R8): clave = `${generation}:${adminId}:${timezone}|${resourceKey}`; el filtro de país vive como
`filters.country: string | null` en el estado del dashboard (solo memoria). Cada bloque tiene un *slot* con `activeKey` y `requestId` monotónico:
cambiar el país aborta la solicitud anterior del slot, incrementa `requestId` y exige scope/key/requestId vigentes para aceptar éxito o error. Las
respuestas obsoletas no alimentan la memoria. Una key con éxito previo se muestra sin reconsultar (sin TTL cliente); "Actualizar"/"Reintentar"
consultan deliberadamente.

Falla de red/5xx con éxito previo de la **misma key** → resultado conservado con aviso "Los datos pueden estar desactualizados" y su hora original;
inválida o 4xx → solo error; otra key → solo error. Logout, expiración, 401 vigente o cambio de `adminId`/`timezone`/generación aborta y vacía todo,
incluido el país seleccionado. Sin `localStorage`/`sessionStorage`/IndexedDB para analíticas.

El valor del país es texto libre del perfil: se envía como `query: { country: <etiqueta exacta> }` por `requestProtected` (tipado
`Record<string, string | number>`); la codificación la hace el cliente de 001 (verificación en quickstart B) y la key canónica usa `encodeURIComponent`.

## R9. Disponibilidad cerrada por defecto

**Decisión**: el registro de 003 (S3) se extiende con DD1–DD4. DD1 y DD2 nacen `enabled: true` con `reviewRef`; DD3 `enabled: false` con
`gates: ["P10"]`; DD4 `enabled: false` con `gates: ["P5"]`. Un bloque bloqueado muestra "No disponible por ahora" con su motivo y **no** tiene
estado de carga ni resultado, no emite solicitudes (tampoco con "Actualizar"/"Reintentar"), no muestra "0", "Sin datos", "Reintentar" ni
"Última consulta". Habilitar es un commit con evidencia (`contracts/analytics-api.md`, "Condiciones de habilitación"). No se habilita por
variable de entorno, forma de respuesta, versión de API ni prueba con mocks.

## R10. Población y comunicación

**Decisión**: la interfaz habla de "usuarios sincronizados" (spec "Población"): son las filas de `dim_users` cargadas por el ETL y pueden excluir
registros que no validan (hoy, edad fuera de 0–120 o no entera; P11). No se afirma que equivalga a todos los registrados en origen. Los textos
viven en un único módulo (`copy.ts`) para auditar FR-039 y el vocabulario compartido ("No disponible por ahora").

## R11. Presentación sin dependencias nuevas

**Decisión**: `HorizontalBarChart` y `DataTable` de 002 (R3), con un cambio mínimo: texto secundario opcional por fila (porcentaje) y clave de fila
por posición (S-D4). Largo de barra por **cantidad** desde cero (como 002), no por porcentaje: así el gráfico no sugiere una parte de un total que
la API no informa para esa vista. La tabla es la alternativa siempre visible. Indicador para edad y para la tarjeta de país. Colores crema, azul
oscuro y celeste de los tokens de 001; 320 px sin desplazamiento horizontal de página.

## R12. Verificación

**Decisión**: Vitest + RTL + user-event + MSW + `vitest-axe` (heredados de 001, bajo G-TEST). Dos niveles separados: (a) **mock** (adapters, estado,
UI); (b) **integración real** contra `APIAdmin/FastApi` (marcada; no corre sin entorno), que incluye la **matriz de colisión de caché de `/country`**
como verificación pendiente del backend. Una prueba con mock nunca cierra un gate ni demuestra que P10 o P5 estén resueltos.

## Cierre de Fase 0

Sin `NEEDS CLARIFICATION`. Propuestas aún no confirmadas por el usuario: DP-1 (rango 0–120), DP-2 (selector), DP-3 ("0 usuarios — 0 %"), DP-4 (±0,01 y
etiqueta filtrada), DP-5 (orden), DP-6 ("Sin nombre"), DP-7 (alcance del bloqueo de país). No bloquean el diseño; cada una está aislada en un punto
del código para cambiarse sin rediseñar.
