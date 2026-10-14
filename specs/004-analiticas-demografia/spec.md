# Feature Specification: Analíticas de Demografía y Dispositivos

**Feature Branch**: `004-analiticas-demografia`
**Created**: 2026-10-14
**Status**: Draft con decisiones del usuario del 2026-10-14 (sin aprobación del equipo completo; ver "Decisiones"). Contrato suficiente y métrica habilitada: edad promedio y género. **Bloqueadas**: país (P10, la caché de `/country` puede devolver datos cruzados) y marca de dispositivo (P5, no existe el dato)
**Input**: User description: "004-analiticas-demografia: que Admin y SUPERADMIN consulten estadísticas
agregadas de demografía y dispositivos de los usuarios de la app (edad promedio, distribución por
género, distribución por país con filtro por país y distribución por marca de dispositivo), mediante
indicadores, barras con cantidad y porcentaje y tablas accesibles, en una sección 'Demografía y
dispositivos' que convive con las demás secciones del dashboard de 002."

## Objetivo, alcance y exclusiones

**Objetivo**: que cualquier administrador autenticado conozca el perfil agregado de los usuarios de la
app (edad, género, país y dispositivo) sin que el panel invente categorías, cambie denominadores,
deduzca datos ausentes ni combine respuestas. Es un módulo de **analíticas agregadas de solo lectura**.

**Incluye** (referencias `A#` y `§` al contrato `docs/contrato-apiadmin.md`; `DD1`–`DD4` son
identificadores propios de esta spec, en el orden pedido):

| Id | Métrica | Analítica | Endpoint y campos | Estado en v1 |
|---|---|---|---|---|
| DD1 | Edad promedio | A11 | `GET /api/admin/analytics/age/average` → `avg_age` | Habilitada |
| DD2 | Distribución por género | A13 | `GET /api/admin/analytics/gender` → `labels`, `values`, `percentages` | Habilitada |
| DD3 | Distribución por país y país seleccionado | A14 | `GET /api/admin/analytics/country` (opcional `?country=`) → `labels`, `values`, `percentages` | **Bloqueada por P10** (claves de caché sin separar; datos cruzados posibles) |
| DD4 | Distribución por marca de dispositivo | A9 | `GET /api/admin/analytics/devices` hoy devuelve **modelo/plataforma**, no marca | **Bloqueada por P5** (no hay dato de marca) |

Las métricas bloqueadas muestran "No disponible por ahora" (mensaje compartido con 002 y 003), sin consulta ni valores.

**Excluye**:
- Tiempo de pantalla por rango de edad (002) y tareas y competencias (003).
- Edición del perfil propio, email y contraseña (feature 005) y gestión de administradores (feature 006).
- Listados individuales, edición de datos demográficos y exportaciones.
- Filtro por región (pospuesto: RP-01) y cualquier otro filtro que estos endpoints no admitan.
- Distribución o histograma de edades, porcentajes de dispositivos calculados en el panel y bloque de
  modelo de dispositivo (RP-02 a RP-04; decisión del usuario del 2026-10-14). Tiempo real y ejecución manual del ETL.

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Organización de features** (decisión confirmada por el usuario, 2026-10-14): seis features. 001 acceso y
  sesión; 002 actividad y uso; 003 tareas y competencias; **004 demografía y dispositivos (esta)**; 005 perfil,
  email y contraseña; 006 gestión de administradores. `docs/features.md` y la spec 003 se actualizaron en esta
  tarea. Las referencias "004 (antes 005/006)" que subsisten en 001 y 002 son de la partición anterior de cuatro
  features y deben leerse como 005 y 006; no se modificaron en esta tarea.
- **Ubicación**: la sección "Demografía y dispositivos" vive en el dashboard de 002 (ruta `/`), junto a
  "Actividad y uso" y "Tareas y competencias". No crea ruta ni login.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, V, VI, VII y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md` §1, §5 (A9, A11, A13, A14), §9.1–§9.3, §10–§13, §15;
  `docs/openapi-apiadmin.json`. **Verificado por lectura** (no ejecutado) contra
  `APIAdmin/FastApi/service/app/{routers,services,repositories,dto,cache}/analytics_*`, `config.py`,
  `ETL_Admin/Analitycs/tablaGeneralAdmin.sql` y `service/app/etl/{transformers,etl_firestore_to_postgres}.py`.
  Listado original: `Analitycs/Analyticas del admin.txt`. `APIAdmin/Api` no es referencia.
- **Dependencia de 001** (no implementado): sesión, roles, rutas, cliente HTTP y tratamiento de 401/403/red
  (001 FR-014 a FR-018, FR-019c). No se asume su implementación.
- **Dependencia de 002** (no implementada): contenedor del dashboard, estados de bloque, "Reintentar",
  "Actualizar", "Última consulta", aviso de sincronización, resultados en memoria y presentación (002
  FR-037 a FR-049).
- **Dependencia de 003** (solo diseñada): mecanismo de disponibilidad por métrica con `reviewRef` (003
  FR-017, FR-029), recursos compartidos y registro de secciones del dashboard (003
  `contracts/shared-changes.md`, S2 a S4). Si no están al planificar, se registra como dependencia.
- **Roles**: `Admin` y `SUPERADMIN` por igual; los endpoints solo exigen autenticación.
- **Dependencias externas**: P10 (caché de `/country`; bloquea DD3), P5 (marca; bloquea DD4), P11 (ETL: edad
  inválida), E5 (vocabulario de género), P1 (CORS, pendiente en `APIAdmin/FastApi`) y P9 (OpenAPI). Ninguna
  corrección está aplicada ni se implementa en esta tarea. Ver "Pendientes externos".

## Comportamiento sin conexión

Requiere conexión con APIAdmin. Las estadísticas son una **fotografía** de los datos sincronizados desde la
app cada 12 horas; "Actualizar" no ejecuta el ETL. Los tres conceptos de tiempo, la conservación solo en
memoria y el tratamiento de la pérdida de red son los de 002 (FR-040, FR-041) y 001 (FR-018). Estos
endpoints usan el TTL de 900 s (`cache_ttl_slow`): detalle interno que la interfaz no muestra ni menciona.

**Población.** Las estadísticas cuentan **usuarios efectivamente sincronizados** (filas de `dim_users`). El ETL
descarta al usuario completo si un campo del perfil no valida (hoy, entre otros, una edad que no sea un entero
entre 0 y 120), de modo que la población puede excluir registros y **no equivale necesariamente a todos los
usuarios registrados en origen**. Esto afecta a todas las estadísticas de la sección, no solo a la edad promedio.
La corrección requerida es P11 (ETL); mientras siga pendiente, la interfaz habla de "usuarios sincronizados".

## Contrato verificado por métrica

| Métrica | Contrato suficiente | Motivo |
|---|---|---|
| DD1 | **Sí** | Cálculo y unidad confirmados; el tipo varía (número o texto) y se adapta según §9.1 (alineado el 2026-10-14) |
| DD2 | **Sí** | Vocabulario fijo de 3 categorías + `sin dato`; porcentaje sobre el total de usuarios sincronizados |
| DD3 | **No (bloqueada por P10)** | El cálculo y el denominador global cumplen el requisito, pero la clave de caché permite datos cruzados que el panel no puede detectar ni garantizar |
| DD4 | **No (bloqueada por P5)** | No existe campo de marca en origen, ETL, tabla ni API |

### DD1 — Edad promedio (A11)

- **Endpoint**: `GET /api/admin/analytics/age/average`, sin parámetros. Sin `response_model` (OpenAPI con esquema vacío, P9).
- **Respuesta**: `{"avg_age": 18.0}` en el primer cálculo y `{"avg_age": "18.0000000000000000"}` desde la caché del servidor
  (el `AVG` es `Decimal` y la caché serializa con `default=str`) [real, §9.1]. `null` si no hay filas que promediar.
- **Cálculo**: `AVG(age) FROM dim_users WHERE age IS NOT NULL`. `age` es la edad **declarada** en el perfil de
  la app y copiada por el ETL (`d.get("age")`); no se calcula desde una fecha de nacimiento y solo cambia
  cuando la app la actualiza y el ETL sincroniza. El ETL exige entero entre 0 y 120: si no cumple, **descarta
  al usuario completo** (no queda en `dim_users`; P11).
- **Población**: usuarios sincronizados con edad informada. Sin edad → excluidos del numerador y del denominador. Sin período.
- **Unidad y alcance**: años; usuarios sincronizados que informaron su edad, según el último dato sincronizado.
- **`null`**: sin usuarios o ningún usuario con edad (la API no distingue ambos casos): "Sin datos para calcular la edad promedio".
  Un valor numérico fuera de 0–120 o una respuesta mal formada es error; un string numérico válido se adapta según el contrato.
- **Visualización**: indicador con un decimal ("18,0 años"). Sin distribución ni filtro (el endpoint no los admite).
- **Diferencias**: §9.1 trataba un valor inválido como "Sin datos" y admitía negativos; **se alineó el 2026-10-14**: `null` → sin datos,
  inválido → error. Ver FR-007.

### DD2 — Género (A13)

- **Endpoint**: `GET /api/admin/analytics/gender`, sin parámetros. Respuesta `LabelsValuesResponse` con `percentages` informado.
- **Respuesta [real]**: `{"labels":["sin dato","Mujer"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`. Los `values` llegan como `float` aunque sean conteos.
- **Cálculo**: usuarios agrupados por `CASE WHEN gender IN ('Hombre','Mujer','No binario') THEN gender ELSE 'sin dato'`.
  La coincidencia es exacta (distingue mayúsculas y espacios). `percentage = ROUND(count * 100 / COUNT(*) FROM dim_users, 2)`. Solo
  aparecen categorías con al menos un usuario. Orden de la API: cantidad descendente, sin desempate.
- **Vocabulario real**: en origen es texto libre (`dim_users.gender` "valor libre"). `NULL`, vacío, otra grafía ("hombre"), "Rarito"
  del listado original u otro texto caen en `sin dato`: la API **mezcla "no informado" con "otra respuesta"** (§9.2). Separarlos es un cambio de contrato (E5).
- **Denominador del %**: **todos los usuarios sincronizados**, incluidos los de `sin dato`. Los porcentajes suman ~100 por redondeo.
- **Redondeo**: A13 documenta redondeo a 2 decimales (contrato §5).
- **Población y alcance**: usuarios sincronizados, según el último dato sincronizado; sin período.
- **Visualización**: barras con cantidad y % + tabla.

### DD3 — País (A14) — bloqueada por P10

- **Endpoint**: `GET /api/admin/analytics/country` y `GET /api/admin/analytics/country?country=<valor exacto>` (único parámetro; sin región).
- **Respuesta [real]**: global `{"labels":["sin dato","Argentina"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`;
  con `?country=Argentina` → `{"labels":["Argentina"],"values":[1.0],"percentages":[20.0]}`. Sin coincidencias → `{"labels":[],"values":[],"percentages":[]}` (200, no error).
- **Cálculo**: `COUNT(*) GROUP BY country` con `WHERE country = :country` si hay filtro (igualdad exacta, distingue mayúsculas, acentos y
  espacios). `NULL` → `sin dato`. El texto del país es libre (Firestore, sin normalizar): variantes como "Argentina" y "argentina" son filas distintas.
- **Denominador del %**: **siempre el total global** de `dim_users` (subconsulta sin el filtro, verificada en SQL). El requisito del usuario
  (% respecto del total global con país seleccionado) **se cumple en el cálculo**; falta evidencia de ejecución real. Orden: cantidad descendente, sin desempate.
- **Redondeo**: el código usa `ROUND(…, 2)`, pero A14 no lo documenta como regla contractual (A13 sí). Hasta confirmarlo, el panel no asume la precisión (FR-037).
- **País no informado**: la distribución global incluye `sin dato` (país ausente), que se muestra "No informado" y cuenta en el gráfico y en el denominador.
  **No se ofrece como filtro**: `country=sin dato` compara por igualdad con ese texto y no devuelve a los usuarios sin país. Es una limitación del
  endpoint y la interfaz la informa; no se excluye en silencio del gráfico ni del denominador. Con filtro hay 0 o 1 fila.
- **Caché (P10)**: la clave es `country:{país en minúsculas}` y `country:global` para la consulta sin filtro, incluido `?country=` vacío (valor falso en el servicio, pero que
  filtra por texto vacío en SQL). Un país que difiera de otro solo por mayúsculas, un país llamado "global" o `?country=` vacío comparten clave con otra
  consulta y pueden devolver datos cruzados durante 900 s con una respuesta de forma válida (por ejemplo, una lista vacía cacheada bajo la clave global).
  Cualquier cliente de la API puede provocarlo. **Validar la etiqueta devuelta es una defensa adicional, no una garantía**: no permite detectar
  necesariamente cantidades o porcentajes incorrectos. El problema no se resuelve ni se mitiga de forma suficiente desde el frontend.
- **Parte afectada y estado**: toda consulta a `/country` (distribución global y país seleccionado) comparte ese espacio de claves y no puede
  garantizarse exacta. **DD3 queda bloqueada** ("No disponible por ahora") hasta que P10 esté aplicada y verificada (FR-019a, FR-019b).
- **Visualización (cuando se habilite)**: global → barras con cantidad y % + tabla. País seleccionado → tarjeta con cantidad y "% del total de usuarios de la app".

### DD4 — Marca de dispositivo (A9)

- **Endpoint actual**: `GET /api/admin/analytics/devices`, sin parámetros. Respuesta `{"labels":[…],"values":[…],"percentages":null}`
  [real: `{"labels":["sin dato","Samsung Galaxy S25"],"values":[4.0,1.0],"percentages":null}`].
- **Cálculo**: `COUNT(*) GROUP BY dim_users.device`. En el ETL `device = d.get("model") or d.get("platform")`: es el **modelo** o, si falta, la
  **plataforma** ("Android"); no hay marca. Cada usuario tiene un único valor (un usuario con varios dispositivos cuenta una vez con el último sincronizado).
  `NULL` → `sin dato`. Sin `percentages`.
- **Verificación de ausencia**: no existe ningún campo, columna ni transformación de marca (`brand`, `marca`, `manufacturer`) en `dim_users`,
  el ETL ni la API. **No hay contrato suficiente**: DD4 queda "No disponible por ahora" (FR-020). La marca requiere P5 (origen, ETL, modelo y API).
  El modelo o la plataforma no se muestran como bloque adicional ni como si fueran marca (decisión del 2026-10-14; RP-03).

## Clarifications

### Session 2026-10-14

- Q: ¿Qué texto muestra una métrica bloqueada? → A: "No disponible por ahora", compartido con 002 y 003, sin valores ni detalles internos; "Sin datos" queda para una consulta habilitada con resultado legítimo sin datos suficientes (FR-019a, FR-020, FR-028).
- Q: ¿Se acepta un `avg_age` inválido como "Sin datos"? → A: No. `null` significa "Sin datos para calcular la edad promedio"; un valor fuera de 0–120 o mal formado es error; un string numérico válido se adapta (FR-007; contrato §9.1 alineado).
- Q: ¿Con qué denominador se muestran los porcentajes? → A: Los que entrega la API (total de usuarios sincronizados); el panel no los recalcula ni cambia el denominador (FR-011, FR-016).
- Q: ¿Se infiere la marca desde el modelo o se muestra el modelo como bloque adicional? → A: No a ambas; DD4 queda no disponible hasta que el contrato incluya un campo de marca (FR-021; RP-03).
- Q: ¿Se ofrece "No informado" como filtro de país? → A: No; se muestra en la distribución global, se explica la limitación y no se excluye del gráfico ni del denominador (FR-015).
- Q: ¿Qué se hace si la caché de `/country` puede devolver datos cruzados? → A: La validación de la etiqueta es solo una defensa adicional; DD3 queda bloqueada hasta que P10 se aplique y verifique (FR-019a, FR-019b).
- Q: ¿Cuándo se muestra "Menos de 0,01 %"? → A: Solo con cantidad positiva y redondeo confirmado por el contrato; si la causa está confirmada sin precisión, "0 % por redondeo"; con cantidad cero, "0 %" (FR-037).

## User Scenarios & Testing *(mandatory)*

Datos de referencia para las pruebas (simulados, identificados como tales): **10 usuarios** — edades 18, 20, 22, 26, 28 y 30 (cuatro sin edad);
género: Hombre 4, Mujer 3, No binario 1, sin dato 2; país: Argentina 5, Chile 2, sin dato 3.

### User Story 1 - Ver la edad promedio (Priority: P1)

El administrador ve la edad promedio de los usuarios que informaron su edad.

**Why this priority**: es el indicador más simple de la sección y valida el contenedor, la adaptación de tipos y los estados.

**Independent Test**: con API real o simulada, mostrar el bloque con número, texto numérico, `null` y respuestas inválidas.

**Acceptance Scenarios**:

1. **Valor** — **Given** `avg_age = 24.0` (referencia), **When** ve el bloque, **Then** muestra "24,0 años", "Usuarios sincronizados que informaron su edad" y "Última consulta".
2. **Texto numérico** — **Given** `avg_age = "24.0000000000000000"` (respuesta desde caché), **When** llega, **Then** muestra lo mismo que con el número.
3. **Sin datos** — **Given** `avg_age = null` (base sin usuarios o ninguno con edad), **When** llega, **Then** muestra "Sin datos para calcular la edad promedio" y no 0.
4. **Inválido** — **Given** un valor numérico fuera de 0–120 (`-3`, `150`), un texto no numérico (`"abc"`), `NaN`, `true`, un objeto o la clave ausente, **When** llega, **Then** muestra "No se pudo interpretar la respuesta" con "Reintentar" y no 0 ni "Sin datos": una respuesta inválida no se convierte en ausencia de datos.
5. **Edad incompleta** — **Given** usuarios sin edad, **When** ve el valor, **Then** el promedio sale solo del campo recibido; el panel no estima cuántos usuarios faltan ni los cuenta como 0.
6. **Sin extras** — **Given** el bloque con valor, **When** se lee, **Then** no hay histograma, distribución ni filtro de edad.

---

### User Story 2 - Ver la distribución por género (Priority: P1)

El administrador ve cuántos usuarios hay por género y qué porcentaje representan del total de usuarios.

**Why this priority**: es una distribución categórica con cantidad y porcentaje; fija las reglas de rótulos, denominador y validación que reutilizan país y marca.

**Independent Test**: con la referencia, con categorías desconocidas, sin usuarios y con respuestas incompatibles.

**Acceptance Scenarios**:

1. **Conocidas y no informado** — **Given** `labels=["Hombre","Mujer","No binario","sin dato"]`, `values=[4,3,1,2]`, `percentages=[40,30,10,20]`, **When** ve el bloque, **Then** muestra barras y tabla con "Hombre 4 (40 %)", "Mujer 3 (30 %)", "No binario 1 (10 %)" y "No informado u otra respuesta 2 (20 %)", en ese orden.
2. **Denominador visible** — **Given** el bloque con datos, **When** se lee, **Then** indica que el porcentaje es sobre todos los usuarios sincronizados, incluidos quienes no informaron; el panel no lo recalcula.
3. **Etiqueta desconocida** — **Given** una etiqueta fuera del vocabulario (por ejemplo, un valor nuevo del contrato), **When** llega, **Then** se muestra tal como llega, en fila propia y antes de "No informado u otra respuesta"; no se fusiona ni se reasigna.
4. **Categoría ausente** — **Given** que ningún usuario es "No binario", **When** llega la respuesta, **Then** esa categoría no aparece y no se agrega en cero.
5. **Redondeo** — **Given** porcentajes que suman 99,99 o 100,01, **When** llegan, **Then** el bloque es válido (no se exige 100).
6. **Sin usuarios** — **Given** `labels=[]`, **When** llega, **Then** muestra "Todavía no hay usuarios sincronizados", sin barras ni ceros, y no es error.
7. **Respuesta incompatible** — **Given** `labels` y `values` de distinta longitud, un conteo negativo o decimal, un porcentaje fuera de 0–100 o no numérico, `percentages` ausente, o porcentajes que no corresponden a `value ÷ suma × 100` con tolerancia de 0,01, **When** llega, **Then** el bloque muestra error con "Reintentar", sin barras parciales.
8. **Sin asignar** — **Given** usuarios sin género, **When** se ve, **Then** no se les asigna ninguna categoría y no aparece el término "Rarito" ni otro del listado original.

---

### User Story 3 - Ver usuarios por país y consultar un país (Priority: P1, **bloqueada por contrato**)

El administrador ve la distribución global por país y puede elegir un país para ver cuántos usuarios tiene y qué porcentaje del total de la app representan.

**Why this priority**: es el único requisito de la sección con un filtro real y con riesgo de mostrar un porcentaje sobre el denominador equivocado. Su prioridad es de valor; su disponibilidad depende de P10 (la caché de `/country` puede devolver datos cruzados).

**Independent Test**: mientras P10 esté pendiente, comprobar el estado "No disponible por ahora" y que no se consulta `/country`. Una vez habilitada, verificarla con la referencia, con un país sin usuarios, con respuestas filtradas inválidas y con cambios rápidos de selección, y con evidencia de la corrección de caché, no solo con respuestas simuladas.

**Acceptance Scenarios**:

*Entrega actual (sin P10):*

1. **No disponible** — **Given** que la caché de `/country` puede devolver datos cruzados (P10 pendiente), **When** abre el dashboard, **Then** el bloque de país muestra "No disponible por ahora: la distribución por país está en revisión", sin selector, sin barras, sin valores, sin "0", sin "Sin datos", sin "Reintentar" ni "Última consulta", y **no** consulta `/country` (ni al montar, ni con "Actualizar" ni con "Reintentar").
2. **Independencia** — **Given** DD3 no disponible, **When** se ve la sección, **Then** edad y género funcionan con normalidad.
3. **Habilitación deliberada** — **Given** que P10 se aplicó en la API pero la versión del contrato que la cierra y su verificación no están registradas en el panel, **When** se ve el dashboard, **Then** el bloque sigue no disponible (FR-019b).
4. **Sin sustitutos** — **Given** DD3 no disponible, **When** se ve la sección, **Then** no se reconstruye la distribución desde otras respuestas ni se ofrece un filtro simulado.

*Cuando se habilite (P10 aplicada y verificada):*

5. **Distribución global** — **Given** `labels=["Argentina","sin dato","Chile"]`, `values=[5,3,2]`, `percentages=[50,30,20]`, **When** ve el bloque, **Then** muestra barras y tabla con "Argentina 5 (50 %)", "Chile 2 (20 %)" y "No informado 3 (30 %)", con "No informado" al final, incluido en el gráfico y en el denominador.
6. **Selección** — **Given** el selector con "Todos los países" (por defecto), "Argentina" y "Chile", y una nota visible que explica que no se puede filtrar por país no informado, **When** elige "Chile", **Then** consulta `country=Chile` y muestra una tarjeta "Chile: 2 usuarios — 20 % del total de usuarios de la app".
7. **No informado no es filtro** — **Given** "No informado" en la distribución global, **When** abre el selector, **Then** no figura como opción, pero sigue visible en el gráfico y en la tabla.
8. **No 100 % del subconjunto** — **Given** `?country=Chile` → `values=[2]`, `percentages=[20]`, **When** se muestra, **Then** el porcentaje es 20 %; el panel no lo recalcula sobre el subconjunto ni lo reconstruye con la respuesta global.
9. **Independencia del filtro** — **Given** un país seleccionado, **When** se ve la sección, **Then** edad, género, la distribución global de países y los dispositivos no cambian ni se reconsultan.
10. **País sin usuarios** — **Given** `?country=Peru` → `labels=[]`, **When** llega, **Then** muestra "Sin usuarios en Peru" y "0 usuarios — 0 %", y no es error ni respuesta inválida.
11. **Respuesta filtrada inválida** — **Given** una respuesta filtrada con más de una fila, con una etiqueta distinta del país pedido, sin `percentages` o con porcentaje fuera de 0–100, **When** llega, **Then** la tarjeta muestra error con "Reintentar" y no un valor. Esta validación es una defensa adicional: no garantiza que cantidades o porcentajes sean correctos.
12. **Cambios rápidos** — **Given** 20 cambios de país con respuestas desordenadas, **When** termina el último, **Then** la tarjeta muestra el resultado del último país; el resultado de otro país nunca se presenta como el actual.
13. **Falla aislada del país** — **Given** que la consulta filtrada falla, **When** ocurre, **Then** solo la tarjeta muestra el error y la distribución global sigue visible.
14. **Texto libre** — **Given** "Argentina" y "argentina" como filas distintas, **When** se ven, **Then** se muestran separadas, sin fusionar ni normalizar.
15. **Etiqueta vacía** — **Given** una etiqueta vacía o de solo espacios, **When** se ve, **Then** la tabla la muestra como "Sin nombre" y no es seleccionable.
16. **Porcentaje redondeado** — **Given** una cantidad positiva con porcentaje `0`, **When** se muestra, **Then** dice "Menos de 0,01 %" solo si el contrato confirma el redondeo a 2 decimales del endpoint; "0 % por redondeo" solo si se confirma que el redondeo es la causa sin conocer la precisión; y "0 %" tal como llega en cualquier otro caso. Con cantidad cero dice "0 %".
17. **Sin región** — **Given** el bloque, **When** se lee, **Then** no hay filtro ni agrupación por región.

---

### User Story 4 - Estados, errores, reintento, actualización y convivencia (Priority: P1)

Cada bloque carga, falla y se reintenta por separado, y la sección convive con las demás.

**Why this priority**: garantiza que un fallo aislado no inutilice el dashboard (Constitution VII).

**Independent Test**: simular por bloque fallas de red, 5xx, 401, 403 y 422, con todas las secciones visibles.

**Acceptance Scenarios**:

1. **Convivencia y aislamiento** — **Given** el dashboard con las secciones de 002, 003 y esta, **When** falla un bloque, **Then** el resto de la sección y de las otras sigue funcionando y "Reintentar" repite solo ese bloque (en país, la distribución global y la tarjeta se reintentan por separado).
2. **Actualizar** — **Given** el dashboard cargado, **When** pulsa "Actualizar", **Then** se reconsultan los bloques habilitados con el país vigente (cuando DD3 esté habilitada); DD3 y DD4 no disponibles no se consultan y no se dispara ningún ETL.
3. **Falla con resultado previo** — **Given** un resultado previo del mismo bloque y país, **When** una consulta falla por red o 5xx, **Then** el resultado sigue visible con "Los datos pueden estar desactualizados", su "Última consulta" original y "Reintentar"; una respuesta inválida o un 4xx muestran solo el error; un país sin éxito previo muestra solo el error.
4. **401 / 403 / 422** — **Given** esas respuestas, **When** ocurren, **Then** 401 y vencimiento siguen 001; 403 informa "No tenés permiso para esta acción" en el bloque sin cerrar sesión; 422 muestra un mensaje en español normalizado desde `detail` (texto o lista).
5. **Frescura** — **Given** un bloque con resultado, **When** se muestra, **Then** figura "Última consulta: DD/MM/AAAA HH:MM" propia (también por país) y el aviso "Los datos se sincronizan desde la app cada 12 horas".
6. **Sesión** — **Given** una consulta en vuelo, **When** el usuario cierra sesión, vence la sesión o cambia de administrador, **Then** la respuesta se descarta, no queda ningún resultado ni país seleccionado y nada se restaura con respuestas tardías.

---

### User Story 5 - Marca de dispositivo (Priority: P2, **bloqueada por contrato**)

El administrador ve cuántos usuarios usan cada marca de dispositivo (por ejemplo, Samsung o Motorola).

**Why this priority**: es parte del alcance pedido, pero hoy no existe el dato de marca. Documenta el comportamiento esperado y evita presentar modelos como marcas.

**Independent Test**: mientras esté bloqueada, comprobar que el bloque no consulta ni muestra valores. Una vez habilitada, verificarla con evidencia de contrato, no solo con respuestas simuladas.

**Acceptance Scenarios**:

1. **No disponible** — **Given** que no hay campo de marca (P5), **When** abre el dashboard, **Then** "Usuarios por marca de dispositivo" muestra "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas", sin valores, sin "0", sin "Sin datos", sin "Reintentar" ni "Última consulta", y no consulta `/devices` ni otro endpoint de marca.
2. **Sin deducir** — **Given** que `/devices` devuelve "Samsung Galaxy S25" o "Android", **When** se ve la sección, **Then** el panel no lo agrupa ni lo rotula como marca ("Samsung"), no lo muestra como bloque adicional de modelo o plataforma y no usa listas, prefijos o coincidencias de texto para inferir marcas.
3. **Independencia** — **Given** DD4 no disponible, **When** se ve la sección, **Then** edad y género funcionan con normalidad.
4. **Habilitada** — **Given** un contrato con campo explícito de marca y DD4 habilitada de forma deliberada, **When** llega `labels=["Samsung","Motorola","sin dato"]` con `values=[3,2,1]`, **Then** muestra barras con cantidad y "No informado" para los usuarios sin marca, sin marca inventada y sin porcentaje salvo que el contrato lo entregue.
5. **Contrato incompleto** — **Given** que el endpoint solo devuelve modelos o plataforma, **When** se evalúa habilitarla, **Then** permanece no disponible.

---

### User Story 6 - Uso en celular y con teclado (Priority: P2)

La sección se lee y opera en pantallas de 320 px y solo con teclado.

**Why this priority**: Constitution VII exige adaptabilidad y accesibilidad.

**Independent Test**: recorrer la sección a 320, 768 y 1280 px y solo con teclado.

**Acceptance Scenarios**:

1. **Celular** — **Given** 320 px, **When** ve la sección, **Then** los bloques se apilan sin desplazamiento horizontal de la página; barras y tabla se adaptan o desplazan solo su contenedor.
2. **Teclado** — **Given** navegación solo con teclado, **When** recorre la sección, **Then** los botones y, cuando DD3 esté habilitada, el selector de país se alcanzan en orden lógico, con foco visible, y se operan sin mouse.
3. **Alternativa textual** — **Given** cada gráfico, **When** un lector de pantalla lo recorre, **Then** dispone de una tabla con los mismos valores, unidad y denominador.
4. **Color** — **Given** barras y estados, **When** se ven, **Then** el significado no depende solo del color.

---

### Edge Cases

- **Base sin usuarios**: DD1 `null` → "Sin datos para calcular la edad promedio"; DD2 y, cuando se habiliten, DD3 y DD4 → vacío "Todavía no hay usuarios sincronizados"; el selector de país solo ofrece "Todos los países".
- **Datos demográficos incompletos**: sin edad → fuera del promedio; sin género → "No informado u otra respuesta"; sin país o sin dispositivo → "No informado". Nunca se asigna un valor.
- **Usuarios descartados por el ETL** (hoy, edad fuera de 0–120 o no entera; P11): no están en ninguna métrica ni como "No informado" ni en los denominadores. La población son usuarios sincronizados y puede ser menor que la de origen.
- **País "No informado"**: aparece en la distribución global y cuenta en el denominador, pero no es seleccionable como filtro (la API no puede filtrar ausentes); la interfaz lo explica.
- **País seleccionado que desaparece tras una actualización** (cuando DD3 esté habilitada): se conserva la selección; su respuesta vacía se muestra como "Sin usuarios en [país]".
- **Caché de `/country`**: nombres que difieren solo por mayúsculas, un país llamado "global" o `?country=` vacío pueden producir datos cruzados indetectables (P10); por eso DD3 está bloqueada y la validación de la etiqueta devuelta no se considera garantía.
- **Porcentaje redondeado a 0 con cantidad positiva**: "Menos de 0,01 %" solo si el contrato confirma el redondeo a 2 decimales del endpoint; "0 % por redondeo" solo si se confirma que es la causa sin precisión conocida; en otro caso "0 %" tal como llega. Con cantidad cero, "0 %". No se inventa un umbral.
- **Redondeo de porcentajes**: no se exige que sumen 100.
- **Conteos recibidos como `4.0`**: se muestran enteros; como texto (`"4"`), son inválidos.
- **Un conteo de 1 en una categoría o país**: el panel no oculta ni agrupa valores pequeños; mostrar solo agregados que entrega la API.
- **Cambios de filtro durante un reintento o una actualización**: solo cuenta la selección vigente.
- **Cambio de administrador o cierre de sesión con resultados conservados**: se eliminan junto con el país seleccionado.
- **Rol**: la visibilidad de la sección no depende del rol.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y estructura**

- **FR-001**: El dashboard MUST incluir una sección titulada exactamente "Demografía y dispositivos", disponible para `Admin` y `SUPERADMIN` autenticados y protegida por la sesión de 001. Sin sesión válida no se muestra contenido ni se consultan los endpoints. MUST convivir con las demás secciones sin modificar sus bloques, filtros, estados ni consultas, y MUST NOT crear otra ruta de autenticación.
- **FR-002**: Cada métrica (DD1, DD2, DD3 y DD4) MUST ser un bloque independiente con su propio estado de carga, valor, sin datos, vacío, error, reintento y no disponible. En DD3, la distribución global y el país seleccionado MUST tener estados y reintentos separados. Un fallo aislado MUST NOT inutilizar los demás bloques ni otras secciones.
- **FR-003**: La sección MUST ser de solo lectura y agregada. MUST NOT ofrecer crear, modificar ni eliminar datos demográficos, ni mostrar listados o identificadores de usuarios, ni exportaciones.
- **FR-004**: La feature MUST reutilizar de 001 y 002 sesión, cliente HTTP, consulta con descarte, estados de bloque, "Reintentar", "Actualizar", "Última consulta", aviso de sincronización y resultados en memoria, y de 003 la disponibilidad por métrica y el registro de secciones. MUST NOT duplicarlos ni asumir que estén implementados.
- **FR-005**: El panel MUST NOT ofrecer filtros que los endpoints no admitan: el único filtro de la sección es el país de DD3 (FR-015, disponible cuando DD3 se habilite). MUST NOT existir filtro por región, edad, género ni dispositivo.

**DD1 — Edad promedio**

- **FR-006**: DD1 MUST consultar `GET /api/admin/analytics/age/average` sin parámetros y leer `avg_age`. Definición: promedio de la edad declarada en el perfil entre los usuarios sincronizados con edad informada; los usuarios sin edad no cuentan y nunca se tratan como 0. Unidad: "años". Alcance: "Usuarios sincronizados que informaron su edad".
- **FR-007**: El adaptador MUST distinguir tres casos, alineados con el contrato §9.1: (a) `null` → "Sin datos para calcular la edad promedio"; (b) número finito entre 0 y 120, o texto que cumpla `/^\d+(\.\d+)?$/` convertido a un número dentro de ese rango → valor (adaptación admitida por el contrato); (c) cualquier otro valor (número negativo o mayor que 120, `NaN`, texto no numérico, booleano, objeto, arreglo, clave ausente) → respuesta inválida mostrada como error. Una respuesta inválida MUST NOT convertirse en "Sin datos" ni en 0. La conversión de texto aplica solo a esta métrica y a los campos que el contrato declare.
- **FR-008**: DD1 MUST mostrarse como indicador con un decimal en español ("24,0 años"). MUST NOT mostrar distribución ni histograma de edades, ofrecer filtro de edad, estimar cuántos usuarios tienen edad ni combinarse con otra respuesta.

**DD2 — Género**

- **FR-009**: DD2 MUST consultar `GET /api/admin/analytics/gender` sin parámetros y mostrar `labels`, `values` y `percentages` tal como los entrega la API, como barras con cantidad y porcentaje visibles y tabla accesible. Unidad: "usuarios" y "% del total de usuarios".
- **FR-010**: Rótulos de presentación (no cambian el valor): `Hombre` → "Hombre"; `Mujer` → "Mujer"; `No binario` → "No binario"; `sin dato` → "No informado u otra respuesta" (la API mezcla ausentes y valores no reconocidos). Cualquier otra etiqueta MUST mostrarse tal como llega, en fila propia. MUST NOT crear categorías, usar términos del listado original que no estén en el vocabulario, asignar género ni fusionar categorías.
- **FR-011**: El porcentaje MUST ser el de la API, calculado sobre **todos los usuarios sincronizados** (incluidos `sin dato`). El bloque MUST indicarlo en texto. El panel MUST NOT cambiar el denominador ni recalcular, ni afirmar que equivale a todos los usuarios registrados en origen (P11).
- **FR-012**: Orden determinista: "Hombre", "Mujer", "No binario", otras etiquetas por nombre ascendente y "No informado u otra respuesta" al final. Una categoría que no llega MUST NOT agregarse con 0.

**DD3 — País (bloqueada por P10; los requisitos FR-013 a FR-019 definen su comportamiento una vez habilitada)**

- **FR-013**: DD3 MUST consultar `GET /api/admin/analytics/country` (sin parámetros) para la distribución global y mostrarla como barras con cantidad y porcentaje visibles y tabla accesible. Definición: usuarios por país tal como figura en el perfil (texto libre sin normalizar); `sin dato` = país ausente, rotulado "No informado" e incluido en el gráfico y en el denominador. Porcentaje: el de la API, sobre el total global de usuarios sincronizados.
- **FR-014**: La distribución global MUST ordenarse por cantidad descendente, desempate por nombre ascendente y "No informado" al final. MUST mostrar una fila por país, sin límite, sin agrupación en "Otros" ni fusión de variantes de escritura; si no entran, el contenedor se desplaza. Una etiqueta vacía o solo de espacios MUST mostrarse como "Sin nombre" (el valor no cambia).
- **FR-015**: Las etiquetas del selector MUST salir de la distribución global recibida. El selector MUST ofrecer "Todos los países" (por defecto, sin consulta filtrada) y los países de esa distribución, y MUST NOT ofrecer "No informado" ni etiquetas vacías (la API no puede filtrar ausentes) ni permitir texto libre. El bloque MUST informar con una nota visible que no se puede filtrar por país no informado, y MUST NOT excluir "No informado" del gráfico, de la tabla ni del denominador. Si la distribución global no está disponible, el selector no ofrece países.
- **FR-016**: Al elegir un país, el panel MUST consultar `GET /api/admin/analytics/country?country=<etiqueta exacta>` y mostrar una tarjeta con la **cantidad de usuarios** y el **porcentaje del total global de usuarios de la app**, tal como los devuelve la API ("% del total de usuarios de la app"). MUST NOT recalcular el porcentaje, presentar un 100 % del subconjunto como global ni reconstruirlo combinando la respuesta global con la filtrada.
- **FR-017**: La respuesta filtrada MUST ser válida si tiene como máximo una fila, su etiqueta es exactamente el país pedido y, si hay fila, `percentages` es un arreglo de igual longitud con un número entre 0 y 100. Esta validación es una **defensa adicional, no una garantía de exactitud**: no detecta necesariamente cantidades o porcentajes incorrectos ni sustituye a P10. Una respuesta vacía (`labels: []`) MUST mostrarse como "Sin usuarios en [país]" y "0 usuarios — 0 %", y MUST NOT tratarse como error ni como respuesta inválida. Una respuesta que incumpla lo anterior MUST mostrar error en la tarjeta.
- **FR-018**: El filtro MUST afectar solo a la tarjeta del país seleccionado: MUST NOT modificar ni reconsultar DD1, DD2, la distribución global ni DD4. Al cambiar de país MUST descartar la respuesta en vuelo de la selección anterior (002 FR-008; 003 FR-008) y MUST NOT mostrar el resultado de otro país como actual. La selección vive solo en memoria y se pierde al recargar, cerrar sesión o cambiar de administrador.
- **FR-019**: El panel MUST NOT ofrecer filtro ni agrupación por región (RP-01).
- **FR-019a**: Mientras P10 no esté aplicada y verificada, DD3 (distribución global y país seleccionado) MUST permanecer en el estado no disponible con el título "Usuarios por país" y el texto "No disponible por ahora: la distribución por país está en revisión". MUST NOT consultar `/country` (tampoco con "Actualizar" ni "Reintentar"), MUST NOT mostrar selector, valores, "0", "Sin datos", "Reintentar" ni "Última consulta", MUST NOT nombrar módulos internos ni detalles de caché, y MUST NOT corregir, mitigar ni dar por resuelto el problema de caché desde el frontend.
- **FR-019b**: La habilitación de DD3 MUST ser un cambio deliberado asociado a la versión del contrato que cierre P10, mediante la constante de disponibilidad por métrica de 003 (FR-017, FR-029) con evidencia, y MUST NOT hacerse por variable de entorno, por la forma de la respuesta ni por una consulta de versión. La evidencia MUST incluir: claves de la consulta global y de las filtradas separadas, país identificado con el mismo criterio que el contrato (igualdad exacta), y una prueba contra la API real con "Argentina"/"argentina", "Global"/"global" y `?country=` vacío, con caché fría y caliente y consultas intercaladas de otros clientes. Una prueba solo con datos simulados no la habilita.

**DD4 — Marca de dispositivo**

- **FR-020**: Mientras no exista un campo de marca en el contrato (P5), DD4 MUST permanecer en el estado no disponible con el título "Usuarios por marca de dispositivo" y el texto "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas". MUST NOT consultar `/devices` ni otro endpoint de marca (tampoco con "Actualizar" ni "Reintentar"), MUST NOT mostrar valores, "0", "Sin datos", "Reintentar" ni "Última consulta", y MUST NOT nombrar módulos internos.
- **FR-021**: El panel MUST NOT deducir marcas desde nombres de modelo ni de plataforma mediante reglas, listas, prefijos o coincidencias de texto, ni presentar el resultado actual de `/devices` como distribución por marca, ni mostrar modelo o plataforma como bloque adicional en v1 (RP-03). Un dispositivo sin información MUST rotularse "No informado", sin marca inventada.
- **FR-022**: La habilitación de DD4 MUST ser un cambio deliberado asociado a la versión del contrato que cierre P5, mediante la constante de disponibilidad por métrica de 003 (FR-017, FR-029) con evidencia, y MUST NOT hacerse por variable de entorno, por la forma de la respuesta ni por una consulta de versión. El contrato mínimo MUST incluir: campo explícito de marca en origen, ETL, modelo y API; endpoint y respuesta documentados; conteo de **usuarios** (no de dispositivos) con la regla para usuarios con más de un dispositivo; y el tratamiento de la marca ausente.
- **FR-023**: Una vez habilitada, DD4 MUST mostrarse como barras con cantidad visible y tabla accesible, aplicar las reglas de FR-024 a FR-027, y mostrar porcentaje solo si el contrato lo entrega (RP-02). El modelo de dispositivo MUST NOT reemplazar a la marca (RP-03).

**Validación y presentación de distribuciones (DD2, DD3 y DD4)**

- **FR-024**: El adaptador MUST validar sobre entrada `unknown`: `labels` arreglo de textos; `values` arreglo de igual longitud con enteros seguros ≥ 0 (`4.0` válido; texto, decimal no entero, negativo o no finito, inválido); `percentages` (DD2, DD3) arreglo de igual longitud con números finitos entre 0 y 100, sin conversión de texto. Cualquier incumplimiento MUST invalidar todo el bloque (sin filas parciales) y mostrarse como error, nunca como 0 ni vacío.
- **FR-025**: El panel MUST NOT exigir que los porcentajes sumen exactamente 100. En DD2 y en la distribución global de DD3, donde los `values` suman el total de usuarios sincronizados, cada porcentaje MUST coincidir con `value ÷ suma de values × 100` dentro de ±0,01 (precisión de 2 decimales documentada para DD2 y observada para DD3); si no, la respuesta es inválida. En la respuesta filtrada solo se valida el rango, porque el total global no viene en esa respuesta y no se toma de otra consulta. Estas verificaciones son defensas adicionales: no prueban que los valores sean los correctos.
- **FR-026**: `labels: []` MUST mostrarse como estado vacío ("Todavía no hay usuarios sincronizados" en las distribuciones globales), sin barras ni ceros, y no como error.
- **FR-027**: `sin dato` MUST presentarse como "No informado" (DD2: "No informado u otra respuesta"); las etiquetas repetidas MUST conservarse como filas separadas, distinguidas por posición; ninguna fila se agrega, se fusiona ni se reasigna.

**Estados, errores y frescura**

- **FR-028**: Cada bloque MUST distinguir y mostrar de forma diferente **carga**, **valor** (incluido 0), **sin datos** (`null`, solo DD1), **vacío**, **error** (red, 5xx, 403, otro 4xx o respuesta inválida) y **no disponible** (DD3 por P10 y DD4 por P5). "Sin datos" MUST reservarse a una métrica habilitada cuyo resultado legítimo no tenga datos suficientes (DD1 con `null`); una métrica bloqueada muestra "No disponible por ahora" (mensaje compartido con 002 y 003), sin consulta ni valor.
- **FR-029**: Cada bloque con error MUST ofrecer "Reintentar", que solo repita ese bloque. "Actualizar" del dashboard MUST reconsultar los bloques habilitados con el país vigente (cuando DD3 esté habilitada) y MUST NOT consultar los no disponibles (DD3 y DD4 hoy). Ninguno dispara el ETL ni promete datos nuevos.
- **FR-030**: El panel MUST conservar solo en memoria el último resultado correcto por bloque, país y sesión (002 FR-040): ante falla de red o 5xx con éxito previo de la misma clave, lo mantiene con aviso "Los datos pueden estar desactualizados", su "Última consulta" original y "Reintentar"; una respuesta inválida o un 4xx muestran solo el error. MUST NOT mostrar el resultado de otro país como actual, y MUST eliminar todo al recargar, cerrar sesión, expirar o cambiar de administrador. MUST NOT persistir analíticas en `localStorage`, `sessionStorage` ni IndexedDB.
- **FR-031**: El panel MUST descartar respuestas de un filtro, sesión o generación anteriores (002 FR-008; 001 FR-019c).
- **FR-032**: Cada bloque con resultado MUST mostrar "Última consulta: DD/MM/AAAA HH:MM" (la tarjeta de país, la suya) y la sección MUST mostrar "Los datos se sincronizan desde la app cada 12 horas". El TTL de caché MUST NOT mostrarse ni mencionarse; ninguna hora se presenta como la del ETL.
- **FR-033**: 401, vencimiento, 403, 422 y pérdida de red MUST seguir 001 (FR-016 a FR-018) y 002 (FR-042). El 403 informa "No tenés permiso para esta acción" en el bloque.

**Presentación y accesibilidad**

- **FR-034**: La edad promedio MUST mostrarse como indicador y las distribuciones categóricas como barras, con cantidad y porcentaje visibles cuando el contrato los proporcione. MUST NOT usarse histogramas, gráficos circulares ni gráficos que sugieran partes de un total no informado.
- **FR-035**: Cada visualización MUST identificar métrica, unidad ("años", "usuarios", "% del total de usuarios"), alcance ("Usuarios sincronizados" o "Usuarios sincronizados que informaron su edad"), el denominador del porcentaje y, en DD3, el país vigente en texto.
- **FR-036**: Cada gráfico MUST ofrecer una tabla accesible o texto equivalente con los mismos valores, unidad y denominador (002 FR-045), con el orden de las barras.
- **FR-037**: Los números MUST formatearse en español: conteos enteros con separador de miles; porcentajes con hasta dos decimales y sin ceros finales ("33,33 %"); edad con un decimal. Un conteo cero con porcentaje `0` MUST mostrarse "0 %". Un conteo positivo con porcentaje `0` MUST mostrarse según lo que el contrato confirme del endpoint: (a) "Menos de 0,01 %" solo si el contrato confirma el redondeo a 2 decimales (hoy, DD2; DD3 no lo documenta); (b) "0 % por redondeo" solo si se confirma que esa es la causa sin conocer la precisión; (c) "0 %" tal como llega en cualquier otro caso. El panel MUST NOT inventar el umbral. La unidad concuerda en número (singular solo con el entero 1).
- **FR-038**: El diseño MUST usar los tokens de 001 (crema, azul oscuro, celeste), apilarse sin desplazamiento horizontal desde 320 px, ser operable por teclado con foco visible y no depender solo del color (002 FR-047).
- **FR-039**: Todos los textos MUST estar en español y ser comprensibles para una persona no técnica; MUST NOT nombrar módulos o sistemas internos (APIAdmin, ETL, endpoints, Redis, Firestore, caché) ni nombres de campos (002 FR-049).

### Key Entities

- **Bloque de demografía**: una métrica (DD1–DD4) con endpoint, estado, última consulta exitosa y, en DD3, país seleccionado.
- **Distribución**: lista ordenada de filas `{etiqueta, cantidad, porcentaje?}` con unidad y denominador.
- **País seleccionado**: valor del único filtro de la sección (etiqueta exacta o "Todos los países"), solo en memoria.
- **Indicador**: valor numérico único con unidad y rótulo (edad promedio, tarjeta de país).
- **Disponibilidad de métrica**: constante versionada por métrica con evidencia de habilitación (003).
- **Resultado conservado**: último resultado correcto por bloque, país y sesión, con su hora de consulta (002 FR-040).
- **Requisito pospuesto**: requisito fuera de v1 con identificador `RP-##`, origen y condición para retomarlo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con número, texto numérico, `null` e inválidos (fuera de 0–120 o mal formados), DD1 muestra en el 100 % de las pruebas el valor, "Sin datos para calcular la edad promedio" (solo con `null`) o el error que corresponde, y ningún valor ausente o inválido se muestra como 0 ni como "Sin datos".
- **SC-002**: Con el conjunto de referencia, DD2 muestra en el 100 % de las pruebas las mismas categorías, cantidades y porcentajes que la respuesta, con "No informado u otra respuesta" al final y sin categorías agregadas ni asignadas.
- **SC-003**: Una vez habilitada DD3 (P10), con país seleccionado el porcentaje visible coincide en el 100 % de las pruebas con el de la API (20 % para Chile en la referencia) y nunca se presenta un 100 % del subconjunto como porcentaje global; un país sin usuarios muestra "0 usuarios — 0 %" sin error; "No informado" figura en el gráfico y no en el selector.
- **SC-004**: Mientras P5 y P10 estén pendientes, DD4 y DD3 muestran "No disponible por ahora" y no envían ninguna consulta a `/devices` ni a `/country` en el 100 % de las pruebas (montaje, filtros, "Actualizar", "Reintentar"); en ningún caso se muestra modelo o plataforma como marca.
- **SC-005**: Toda respuesta con `labels` y `values` incompatibles, conteos negativos o decimales, porcentajes inválidos o respuesta filtrada inconsistente se muestra como error en el 100 % de las pruebas, sin barras parciales, ceros ni vacío.
- **SC-006**: Tras 20 cambios rápidos de país con respuestas desordenadas, la tarjeta coincide el 100 % de las veces con el último país elegido.
- **SC-007**: En el 100 % de las pruebas con un bloque forzado a fallar, los demás bloques de todas las secciones siguen mostrando sus datos y "Reintentar" repite solo el bloque afectado.
- **SC-008**: Ante 401, vencimiento, cierre de sesión o cambio de administrador, ningún resultado ni país seleccionado queda visible ni se restaura con respuestas tardías, y no hay analíticas de esta sección en `localStorage`, `sessionStorage` ni IndexedDB.
- **SC-009**: Cada cifra visible coincide con un único campo de una única respuesta, tras el formato; ningún valor se deriva combinando respuestas ni cambiando un denominador.
- **SC-010**: Cada gráfico tiene tabla o texto equivalente con los mismos valores en el 100 % de los casos, y la sección se usa sin desplazamiento horizontal de la página a 320, 768 y 1280 px y solo con teclado.
- **SC-011**: Ningún mensaje nombra módulos internos, campos ni detalles de caché, y la sección no ofrece acciones de creación, edición, eliminación ni exportación.

## Assumptions

- 001, 002 y 003 se implementan antes o junto con esta feature (orden sugerido: 001 → 002 → 003 → 004). Sin sesión de 001 y contenedor de 002 no puede probarse.
- Las pruebas de integración se hacen contra `APIAdmin/FastApi` real con CORS habilitado (P1, hoy pendiente). Las pruebas con API simulada no las sustituyen.
- La población son los usuarios efectivamente sincronizados por el ETL (filas de `dim_users`); puede excluir registros que no validan (P11) y no equivale necesariamente a todos los usuarios registrados en origen. Los endpoints no reciben parámetros de población.
- La edad es un dato declarado por la app y sincronizado cada 12 horas; no se recalcula con el paso del tiempo.
- La lista de países del selector (cuando DD3 se habilite) sale de la respuesta global y refleja el texto libre del perfil.
- Los textos de los estados, rótulos y mensajes son propuestas de redacción, salvo los heredados de 001, 002, 003 y el contrato.
- Se mantienen los tokens visuales, la accesibilidad y las herramientas de 001/002; esta spec no agrega bibliotecas ni elige tecnología.
- La verificación de los cálculos se hizo leyendo el código; la ejecución real contra la API es evidencia pendiente.

## Requisitos pospuestos (fuera de v1)

No se simulan ni se aproximan en el frontend. Cada uno conserva su origen.

| Id | Requisito pospuesto | Origen | Qué se necesita para retomarlo |
|---|---|---|---|
| **RP-01** | Filtro o agrupación por región en países | Listado original ("filtro por regios"); contrato D6/P8 y §12 | Decisión explícita que lo incorpore, y parámetro de región en la API |
| **RP-02** | Porcentaje de dispositivos o marcas calculado en el panel | Contrato A9 y §9.2 lo admiten; esta spec lo difiere (mostrar solo porcentajes que entrega la API) | Que la API devuelva `percentages` para marca, o decisión explícita de calcularlos con denominador documentado |
| **RP-03** | Modelo o plataforma de dispositivo como información adicional | Opcional en la instrucción original; **decidido el 2026-10-14: no se muestra en v1** porque `/devices` mezcla modelo y plataforma y podría leerse como marca | Un contrato que separe modelo de plataforma y una decisión explícita que lo incorpore |
| **RP-04** | Distribución o histograma de edades | Inferido del listado original; ningún endpoint devuelve intervalos (§12) | Endpoint de distribución de edades |

## Pendientes externos

Ninguno se implementa ni se declara resuelto en esta tarea. Los cambios de backend y ETL se conservan como pendientes.

| Id | Pendiente | Responsable | Condición de habilitación o cierre | Condiciona |
|---|---|---|---|---|
| **P5** (D4) | Campo de **marca** en origen, ETL, tabla y API; conteo por usuario; regla para varios dispositivos | App/Firebase (campo), ETL, APIAdmin | Contrato publicado con evidencia (FR-022) | DD4 (**bloquea**) |
| **P10** | **Caché de `/country`**: separar las claves de la consulta global y de las filtradas y usar una identificación de país coherente con el contrato (igualdad exacta, sin `lower()`), evitando colisiones por "global", mayúsculas y `?country=` vacío | APIAdmin | Corrección aplicada y verificada contra la API real (FR-019b); contrato §13 actualizado | DD3 (**bloquea** la distribución global y el país seleccionado) |
| **P11** | **ETL**: conservar al usuario cuando solo la edad no valida y cargar `age` como `NULL`, siempre que los demás datos necesarios sean válidos. Hoy el usuario completo se descarta y desaparece de todos los denominadores | ETL | Corrección aplicada y verificada con usuarios de edad inválida | DD1–DD4 (no bloquea; mientras tanto la población son usuarios sincronizados) |
| **E5** | Vocabulario de género que escribe la app y si "otra respuesta" debe separarse de "no informado" (contrato §9.2, cambio de contrato) | App/Android y APIAdmin | Lista cerrada documentada | DD2 (no bloquea) |
| **E6** | Confirmar el redondeo a 2 decimales del porcentaje de `/country` como regla contractual (A14 no lo documenta) | APIAdmin | Contrato A14 actualizado | DD3: regla de "Menos de 0,01 %" (FR-037) |
| **P1** | CORS de `APIAdmin/FastApi` sin verificar | APIAdmin | Preflight real desde el origen del panel | Integración desde el navegador |
| **P9** | `/age/average` sin `response_model` y con tipo variable | APIAdmin | OpenAPI completo | No bloquea |

## Decisiones

### Confirmadas por el usuario

Sin aprobación del equipo completo ni de App, API o Firebase; la spec no pasó aún por `/speckit-clarify`.

**Instrucción original (2026-10-14):**
- Alcance: edad promedio, género, país con filtro por país y marca de dispositivo; sin filtro por región en v1.
- Edad: `null` → "Sin datos para calcular la edad promedio"; inválido → error; sin distribución ni filtro de edad.
- Género y país: porcentajes y denominadores de la API, sin cambiarlos en el panel; país seleccionado con cantidad y % del total global.
- Marca: sin deducir desde modelos; métrica no disponible hasta que el contrato sea suficiente.
- Reutilización de las políticas de 001/002 (memoria, descarte, frescura, actualización).

**Confirmaciones posteriores (2026-10-14):**
- **Dispositivos**: no se muestra el modelo como bloque adicional en v1; la marca queda no disponible hasta tener el contrato correcto; modelo o plataforma no se presentan como marca (RP-03).
- **Partición**: seis features (001 a 006); `docs/features.md` y la spec 003 actualizados.
- **Mensaje compartido**: "No disponible por ahora" para todas las métricas bloqueadas de 002, 003 y 004; "Sin datos" reservado a una consulta habilitada cuyo resultado legítimo no tenga datos suficientes. Reemplaza el texto "Esta métrica todavía no está disponible".
- **País no informado**: se muestra "No informado" en la distribución global cuando la API lo incluya; no se ofrece como filtro; la limitación se documenta sin excluirlo del gráfico ni del denominador.
- **Caché de países**: la validación de la etiqueta es una defensa adicional, no una garantía. Corrección de backend registrada (P10). Si una consulta puede recibir datos cruzados y no se garantiza su exactitud, la parte afectada queda bloqueada hasta corregir y verificar la caché.
- **Usuarios descartados por edad**: corrección requerida del ETL registrada (P11); mientras tanto la población son usuarios efectivamente sincronizados.
- **Edad promedio**: `null` → sin datos; fuera de 0–120 o mal formada → error; string numérico válido → adaptación según contrato. §9.1 alineado.
- **Porcentaje redondeado**: "Menos de 0,01 %" solo con cantidad positiva y regla de redondeo confirmada; "0 % por redondeo" solo con causa confirmada; con cantidad cero, "0 %".

### Heredadas del contrato (`docs/contrato-apiadmin.md`)

- **D4** — distribución por marca con campo explícito; incumplida hoy (P5).
- **D6** — sin filtro por región en v1 (P8).
- **§9.1/§9.2** — adaptación de la edad (alineada el 2026-10-14); "No informado" y "No informado u otra respuesta" para `sin dato`.

### Propuestas de esta spec (pendientes de confirmación del usuario)

- **DP-1** — Rango válido de edad 0–120 derivado del ETL (FR-007).
- **DP-2** — Selector de país construido solo con la distribución global; sin texto libre ni "No informado" (FR-015).
- **DP-3** — Con una respuesta filtrada vacía, "0 usuarios — 0 %" (FR-017); el "0 %" es el resultado trivial de una cantidad cero.
- **DP-4** — Coherencia de porcentajes con tolerancia de ±0,01 y validación de la etiqueta filtrada, como defensas adicionales (FR-017, FR-025).
- **DP-5** — Orden determinista (género fijo; países por cantidad, nombre y "No informado" al final) (FR-012, FR-014).
- **DP-6** — "Sin nombre" para etiquetas vacías (FR-014).
- **DP-7** — **DD3 completa bloqueada** (distribución global y país seleccionado), no solo el filtro: ambas consultas comparten el espacio de claves de caché y cualquier cliente puede cruzar datos, de modo que ninguna se puede garantizar exacta. Derivada de la regla del usuario sobre caché; puede relajarse solo para la distribución global si el usuario acepta esa exposición residual.

### Aclaraciones requeridas

Ninguna pendiente del usuario: las tres aclaraciones planteadas tras la primera versión (modelo de dispositivo, partición en seis features y mensaje compartido) se resolvieron el 2026-10-14. Solo queda confirmar DP-7 (alcance del bloqueo de país) cuando el usuario lo decida.
