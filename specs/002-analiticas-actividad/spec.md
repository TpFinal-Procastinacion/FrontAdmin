# Feature Specification: Analíticas de Actividad y Uso

**Feature Branch**: `002-analiticas-actividad`
**Created**: 2026-10-13
**Status**: Draft (clarificada el 2026-10-13; bloqueos vigentes: P2 para M3, P7 para M5)
**Input**: User description: "002-analiticas-actividad: que Admin y SUPERADMIN consulten las analíticas
de actividad y uso de la aplicación (usuarios registrados, usuarios activos, tiempo de pantalla por
rango de edad, top 5 de apps y registros por período), con indicadores claros, filtros soportados
por la API y visualizaciones adecuadas."

## Objetivo, alcance y exclusiones

**Objetivo**: que cualquier administrador autenticado vea, en un dashboard responsive, cuántos
usuarios hay, cuántos están activos, cuánto tiempo de pantalla usan, qué apps dominan y cómo se
distribuyen los registros en el tiempo, sin que el panel invente, redefina ni oculte ningún dato.

**Incluye** (referencias `A#` y `§` al contrato `docs/contrato-apiadmin.md`):

| Id | Métrica | Analítica | Endpoint | Estado en v1 |
|---|---|---|---|---|
| M1 | Total de usuarios registrados | A1 | `GET /api/admin/analytics/users/total` | Habilitada |
| M2 | Usuarios activos (día, semana, mes, total) | A2 | `GET /api/admin/analytics/users/active` | Habilitada |
| M3 | Promedio de tiempo de pantalla diario por usuario, por rango de edad | A3 | `GET /api/admin/analytics/screen-time/age-range` | **Bloqueada por P2** |
| M4 | Top 5 de apps por promedio de tiempo de pantalla | A6 | `GET /api/admin/analytics/apps/top5` | Habilitada |
| M5 | Registros de usuarios por período (por mes de alta) | A10 | `GET /api/admin/analytics/registration-period` | **Bloqueada por P7** |

**Excluye** (otras features):
- Tareas, desafíos y competencias → **003**.
- Distribuciones por género, país y marca de dispositivo, y edad promedio → **004**.
- Edición de perfil y gestión de administradores → 004 (antes 005 y 006).
- Exportaciones, actualización en tiempo real, ejecución manual del ETL, filtro por región y
  cualquier filtro que la API no soporte.
- Requisitos pospuestos con trazabilidad propia: ver "Requisitos pospuestos (fuera de v1)".

> **Cambio de partición respecto de `docs/features.md`**: esa propuesta ubicaba A3 y A6 en 003 y
> A11/A13/A14 en 002. Esta spec sigue el reparto pedido para 002 (A1, A2, A3, A6, A10) y 003/004
> pasan a ser tareas+competencias y demografía respectivamente. `docs/features.md` se actualizó
> junto con esta spec.

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, V, VI,
  VII y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md` §1, §5 (A1, A2, A3, A6, A10), §6, §9, §10, §11,
  §12, §13, §15. OpenAPI de referencia: `docs/openapi-apiadmin.json`. Cálculos verificados contra
  `APIAdmin/FastApi/service/app/{routers,repositories,dto,core}`.
- **Dependencia del feature 001** (`specs/001-acceso-panel/spec.md`, **aún no implementado**):
  esta feature **reutiliza** su sesión, protección de rutas, perfil y rol, navegación, layout y su
  tratamiento de 401/403/pérdida de red (FR-014 a FR-018 y FR-021 de 001). **No** define otro
  login ni otro manejo de tokens. De 001 también necesita:
  - el destino `/`, hoy una pantalla de bienvenida (001 FR-027a), que esta feature reemplaza por
    el dashboard sin cambiar la ruta;
  - la zona horaria IANA con la que se inició sesión, para el encabezado `X-Client-Timezone` (M5);
  - un modo de saber cuándo cambia el administrador autenticado o se cierra la sesión, para
    eliminar los resultados en memoria (FR-040);
  - los requisitos trasladados desde 001: indicador "Última consulta" y aviso de sincronización
    cada 12 horas (ver "Requisitos destinados a features posteriores" de 001).
- **Roles**: tanto `Admin` como `SUPERADMIN` pueden consultar estas analíticas. Ningún endpoint de
  analíticas distingue roles (verificado en el router: solo exige autenticación).
- **Dependencias en APIAdmin** (detalle en "Contratos confirmados y pendientes"):
  P1 CORS (**pendiente** en `APIAdmin/FastApi`; bloquea la integración desde el navegador),
  **P2** (bloquea M3), **P7** (bloquea M5), P9 (no bloqueante).
  Ninguna de las correcciones pendientes (P1, P2, P7) está aplicada en APIAdmin/FastApi.
- **Confirmación pendiente con el área Android**: evento que genera el registro de actividad (Q6).
- **Features que dependen de esta**: 003 y 004 reutilizan el contenedor del dashboard, los estados
  de bloque y los componentes de gráfico.

## Comportamiento sin conexión

Requiere conexión con APIAdmin. Las analíticas son una **fotografía** de los datos sincronizados
desde la app, no tiempo real. Actualizar la pantalla vuelve a consultar APIAdmin; **no** ejecuta
el ETL.

Hay tres conceptos de tiempo distintos que el panel no confunde (FR-041):

| Concepto | Qué es | Valor | En la interfaz |
|---|---|---|---|
| Frecuencia del ETL | Cada cuánto se sincronizan los datos desde la app | Cada 12 horas | Texto fijo "Los datos se sincronizan desde la app cada 12 horas". No es la hora de la última sincronización, que la API no informa |
| TTL de caché de APIAdmin | Cuánto tiempo el servidor reutiliza un resultado ya calculado (`config.py`: `cache_ttl_realtime=300`, `cache_ttl_default=600`, `cache_ttl_slow=900`) | 5 a 15 minutos | No se muestra ni se menciona. Solo explica que una consulta reciente puede devolver datos de hasta ese tiempo |
| Hora de consulta | Momento en que el panel recibió la última respuesta correcta de un bloque | Fecha y hora locales | "Última consulta" |

Ante pérdida de red, el panel lo informa como **problema de conexión**, permite reintentar y no
cierra la sesión (001 FR-018). Con la política de memoria de FR-040 (confirmada en Q3), los
últimos resultados correctos siguen visibles con un aviso de desactualización y su fecha y hora de
consulta originales. No se persisten analíticas para uso offline tras recargar la página ni hay PWA.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver cuántos usuarios hay (Priority: P1)

Un administrador abre el panel y ve el total de usuarios registrados como un indicador numérico,
junto con los demás bloques del dashboard.

**Why this priority**: es la métrica base y valida la estructura del dashboard (consulta, estados
y layout) de la que dependen las demás.

**Independent Test**: con APIAdmin real, iniciar sesión y ver el total; repetir con una base sin
usuarios y con la API apagada.

**Acceptance Scenarios**:

1. **Con datos** — **Given** `total_users = 5`, **When** abre el dashboard, **Then** ve "5" con la
   etiqueta "Usuarios registrados" y la unidad "usuarios".
2. **Cero usuarios** — **Given** `total_users = 0`, **When** abre el dashboard, **Then** ve "0"
   como valor válido, con el texto "Todavía no hay usuarios registrados", sin tratarlo como error
   ni como ausencia de datos.
3. **Respuesta inválida** — **Given** una respuesta sin `total_users` o con un valor no numérico o
   negativo, **When** llega, **Then** el bloque muestra error ("No se pudo interpretar la
   respuesta") con "Reintentar" y **no** muestra 0.
4. **Error aislado** — **Given** que este bloque falla, **When** se ve el dashboard, **Then** los
   demás bloques siguen funcionando.



---

### User Story 2 - Ver usuarios activos por período (Priority: P1)

El administrador elige día, semana, mes o total y ve cuántos usuarios estuvieron activos en ese
período.

**Why this priority**: es la métrica de actividad central y la única con filtro de período
obligatorio.

**Independent Test**: consultar cada período con un valor conocido de `fact_user_activity` y
verificar el número y la clave enviada.

**Acceptance Scenarios**:

1. **Total** — **Given** el selector en "Total", **When** consulta, **Then** ve el número de
   usuarios con al menos un día de actividad en toda la historia; no se envía `period_key`.
2. **Día/semana/mes** — **Given** el selector en "Día", "Semana" o "Mes", **When** elige una fecha,
   semana ISO o mes, **Then** el panel envía `period` y un `period_key` generado desde el selector
   (`YYYY-MM-DD`, `IYYY-IW`, `YYYY-MM`) y muestra "Usuarios activos" con el período elegido escrito
   en texto ("Semana 40 de 2026, del 28/09 al 04/10").
3. **Cero activos** — **Given** un período sin actividad, **When** responde `active_users = 0`,
   **Then** ve "0" como dato válido para ese período.
4. **Período en curso** — **Given** un período que incluye la fecha de hoy, **When** se muestra,
   **Then** aparece el aviso "Período en curso: puede estar incompleto hasta la próxima
   sincronización".

5. **Selección inválida** — **Given** un período futuro o una selección incompleta, **When** intenta
   consultar, **Then** el panel no consulta, indica el motivo y conserva el último resultado válido
   etiquetado con su período anterior, sin presentarlo como el de la selección nueva.
6. **Cambio rápido** — **Given** que cambia el período varias veces seguidas, **When** llegan
   respuestas fuera de orden, **Then** se muestra solo la de la última selección.
7. **Un solo valor** — **Given** que la API devuelve un total, **When** se muestra, **Then** es un
   indicador; no se dibuja una serie ni una tendencia.
8. **Qué significa "activo"** — **Given** el bloque, **When** se lee su texto de ayuda, **Then**
   dice "Usuarios con actividad registrada por la app en el período" y **no** afirma que el usuario
   abrió o usó la app, porque el evento que genera el registro no está confirmado (Q6).

---

### User Story 3 - Ver registros de usuarios por período (Priority: P2, **bloqueada por contrato**)

El administrador elige un rango (última semana, último mes, últimos 3 meses, último año o todo) y ve
barras con los registros por mes de alta (registros por período calendario, decisión Q1).

**Why this priority**: es la única métrica de serie temporal; aporta contexto de crecimiento.

**Independent Test**: mientras P7 esté pendiente, comprobar el estado no disponible. Una vez
aplicado P7, consultar cada período con registros conocidos, comparar barras y tabla, y repetir la
consulta con dos zonas horarias distintas.

**Acceptance Scenarios**:

1. **Mientras P7 no esté aplicado** — **Given** que la API puede devolver resultados calculados
   para otra zona horaria, **When** se ve el dashboard, **Then** el bloque está visible en estado
   "No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona
   horaria", **no** consulta el endpoint, **no** muestra barras ni valores y su selector no es
   operable.
2. **Habilitación deliberada** — **Given** que P7 se aplicó, **When** se habilita el bloque,
   **Then** el cambio está asociado a la versión del contrato que lo cierra (FR-036) y no a una
   detección automática.
3. **Zonas distintas (comprobación de P7)** — **Given** dos administradores con zonas horarias
   distintas que consultan el mismo `period`, **When** cada uno consulta, **Then** ninguno recibe
   el resultado calculado para la zona del otro.
4. **Con datos** — **Given** el bloque habilitado, `labels=["2026-08","2026-09"]` y
   `values=[2.0,3.0]`, **When** responde, **Then** ve dos barras en orden cronológico con etiquetas
   "ago 2026" y "sep 2026" y valores enteros "2" y "3".
5. **Vacío** — **Given** `labels=[]`, **When** responde, **Then** ve "No hay registros en este
   período" (estado vacío, distinto de error).
6. **Filtro** — **Given** los 5 períodos admitidos, **When** cambia el selector, **Then** el panel
   envía `period` con uno de los 5 valores del contrato y `X-Client-Timezone` con la zona de la
   sesión.
7. **Alcance del filtro** — **Given** el selector de este bloque, **When** se cambia, **Then** no
   modifica ningún otro bloque.
8. **Cambio rápido** — igual que US2.6.
9. **Aclaración de lo medido** — **Given** el gráfico, **When** se lee su título, **Then** dice
   "Registros por mes de alta" y no "antigüedad de las cuentas" (Q1; la distribución por antigüedad
   es el requisito pospuesto RP-01).

---

### User Story 4 - Ver las 5 apps con mayor tiempo de pantalla (Priority: P2)

El administrador ve barras horizontales con las apps de mayor promedio de tiempo de pantalla.

**Why this priority**: orienta sobre qué apps concentran el uso.

**Independent Test**: contrastar el orden y los valores con `fact_app_usage`.

**Acceptance Scenarios**:

1. **Top completo** — **Given** 5 apps, **When** responde, **Then** ve 5 barras horizontales en el
   orden de la API, cada una con nombre y valor "N min" (promedio por registro de uso diario).
2. **Menos de cinco** — **Given** 2 apps, **When** responde, **Then** muestra 2 barras, sin
   completar con apps ficticias.
3. **Sin datos** — **Given** `labels=[]`, **When** responde, **Then** ve estado vacío.
4. **App sin nombre** — **Given** una etiqueta `"sin dato"`, **When** se muestra, **Then** se lee
   "No informado".
5. **Alcance del promedio** — **Given** el bloque, **When** se lee su subtítulo, **Then** dice
   "Promedio de minutos por día de uso de cada app, sobre todo el historial. No incluye los días en
   que la app no se usó" (Q2).
6. **Sin filtros** — **Given** el bloque, **When** se ve, **Then** no ofrece filtros ni un mínimo de
   usuarios por app.

---

### User Story 5 - Ver tiempo de pantalla por rango de edad (Priority: P2, **bloqueada por contrato**)

El administrador elige un rango de edad (por ejemplo 10–15 o 16–20) y ve el promedio del tiempo
diario de pantalla por usuario, con el mismo peso para cada usuario (ver FR-021 y el "Ejemplo de
cálculo"), sobre todo el historial disponible.

**Why this priority**: es un requisito de negocio explícito, pero hoy la API calcula otra métrica.

**Independent Test**: mientras P2 esté pendiente, comprobar el estado no disponible (1 y 2). Una
vez corregido P2 y habilitado el bloque, cargar el conjunto del "Ejemplo de cálculo" y comparar
el valor con 75 min (4 a 9).

**Acceptance Scenarios**:

1. **Mientras P2 no esté aplicado** — **Given** que la API calcula `AVG(minutes_used)` por registro
   app-día, **When** se muestra el dashboard, **Then** el bloque está visible en estado "No
   disponible por ahora: el cálculo del promedio está en revisión" junto con la definición
   esperada ("Promedio diario de pantalla por usuario, con el mismo peso para cada usuario"), **no**
   consulta el endpoint, **no** muestra ningún valor y sus controles de rango no son operables.
2. **Estado accesible** — **Given** el bloque no disponible, **When** lo recorre un lector de
   pantalla o el teclado, **Then** el estado y su explicación se leen como texto, no dependen solo
   del color y no aparece ningún número.
3. **Habilitación deliberada** — **Given** que P2 se aplicó en la API pero la versión del contrato
   que lo cierra no está registrada en el panel, **When** se ve el dashboard, **Then** el bloque
   sigue no disponible (FR-025).
4. **Con P2 aplicado** — **Given** el contrato corregido y el bloque habilitado, **When** elige un
   rango válido, **Then** ve el promedio en minutos por usuario por día, con el rango escrito y la
   leyenda "Todo el historial disponible".
5. **Fórmula correcta** — **Given** el conjunto del "Ejemplo de cálculo", **When** consulta 10–15,
   **Then** ve "75 min por usuario por día". No son válidos 83,3 (promedio por par usuario-día),
   71,4 (promedio de registros app-día) ni 62,5 (días ausentes como cero).
6. **Apps sumadas sin duplicar** — **Given** un usuario con dos apps el mismo día, **When** se
   calcula, **Then** ese día aporta un solo total diario (suma de sus apps) y ningún registro
   usuario-día-app se cuenta dos veces.
7. **Usuarios con distinta cantidad de días** — **Given** un usuario con 2 días y otro con 4,
   **When** se calcula, **Then** cada uno pesa lo mismo en el resultado final.
8. **Días ausentes y usuarios sin días** — **Given** días sin registros de un usuario y un usuario
   del rango sin ningún día registrado, **When** se calcula, **Then** los días ausentes no cuentan
   como cero y el usuario sin días queda fuera del cálculo.
9. **Extremos del rango** — **Given** usuarios de 10 y de 15 años y otro sin edad, **When**
   consulta 10–15, **Then** los dos primeros entran y el que no tiene edad no.
10. **Rangos válidos** — **Given** los atajos "10–15" y "16–20" o valores propios, **When** ingresa
    mínimo y máximo, **Then** solo se consulta si ambos son enteros entre 0 y 120 y mínimo ≤
    máximo; los extremos están incluidos.
11. **Rango inválido** — **Given** mínimo > máximo, vacíos o decimales, **When** intenta consultar,
    **Then** ve el motivo junto al campo y no se hace la consulta.
12. **Sin datos** — **Given** `avg_minutes = null` (ningún usuario del rango con días
    registrados), **When** responde, **Then** ve "Sin datos para este rango", nunca 0.
13. **Cambio rápido** — igual que US2.6.

---

### User Story 6 - Estados, errores, reintento y actualización (Priority: P1)

Cada bloque se carga y falla por separado, puede reintentarse y el dashboard puede actualizarse.

**Why this priority**: garantiza que un fallo aislado no inutilice el dashboard (Constitution VII).

**Independent Test**: simular con la API real o simulada una falla por bloque, pérdida de red,
401 y 403.

**Acceptance Scenarios**:

1. **Carga independiente** — **Given** que los bloques se piden en paralelo, **When** uno tarda,
   **Then** los demás se muestran apenas responden, cada uno con su indicador de carga.
2. **Error de un bloque** — **Given** que un bloque responde 5xx, **When** se ve el dashboard,
   **Then** solo ese bloque muestra el error y "Reintentar"; reintentar solo vuelve a pedir ese bloque.
3. **Actualizar** — **Given** el dashboard cargado, **When** pulsa "Actualizar", **Then** se vuelven
   a consultar todos los bloques habilitados con sus filtros actuales (no los no disponibles) y se
   actualiza la "Última consulta" de cada uno que responda bien. No se dispara ningún ETL.
4. **Pérdida de conexión** — **Given** resultados previos del mismo bloque y filtro, y una consulta
   que falla por red, **When** ocurre, **Then** se aplica FR-040: se conservan visibles con el aviso
   "No se pudo conectar. Los datos pueden estar desactualizados", su "Última consulta" original
   (fecha y hora) y "Reintentar"; sin resultados previos de ese filtro, solo el error.
5. **401 / expiración** — **Given** una consulta que responde 401 o `expires_at` vencido, **When**
   ocurre, **Then** se aplica 001 FR-016 (cierre único, aviso y login) y no queda contenido ni
   resultados en pantalla.
6. **403** — **Given** un 403, **When** ocurre, **Then** se informa "No tenés permiso para esta
   acción" en el bloque, sin cerrar la sesión (001 FR-017).
7. **Respuesta tardía tras logout** — **Given** una consulta en vuelo, **When** el usuario cierra
   sesión, **Then** la respuesta se descarta (001 FR-019c).
8. **Última consulta** — **Given** un bloque con respuesta exitosa, **When** se muestra, **Then**
   figura "Última consulta: DD/MM/AAAA HH:MM" propia del bloque y el aviso "Los datos se
   sincronizan desde la app cada 12 horas"; nunca se presenta esa hora como la del ETL.
9. **Cambio de filtro con falla** — **Given** un resultado conservado para un filtro y un cambio a
   otro filtro cuya consulta falla, **When** ocurre, **Then** el bloque muestra solo el error del
   filtro nuevo; el resultado del filtro anterior no se muestra como si correspondiera al nuevo.
10. **Eliminación de resultados** — **Given** resultados conservados, **When** el usuario recarga la
    página, cierra sesión o ingresa otro administrador, **Then** no queda ningún resultado
    conservado ni se restaura.

---

### User Story 7 - Uso en celular y con teclado (Priority: P2)

Todas las métricas se leen y operan en pantallas de 320 px y solo con teclado.

**Why this priority**: Constitution VII exige adaptabilidad y accesibilidad.

**Independent Test**: recorrer el dashboard a 320, 768 y 1280 px y solo con teclado.

**Acceptance Scenarios**:

1. **Celular** — **Given** 320 px, **When** ve el dashboard, **Then** los bloques se apilan sin
   desplazamiento horizontal de la página; los gráficos se adaptan o permiten desplazar solo su
   propio contenedor.
2. **Teclado** — **Given** navegación solo con teclado, **When** recorre el dashboard, **Then** todos
   los selectores, campos y botones se alcanzan en orden lógico con foco visible y se operan sin mouse.
3. **Alternativa textual** — **Given** cualquier gráfico, **When** un usuario de lector de pantalla
   lo recorre, **Then** dispone de una tabla accesible o un texto equivalente con los mismos valores,
   unidad y período.
4. **Color** — **Given** barras y estados, **When** se ven, **Then** el significado no depende solo del
   color.

---

### Edge Cases

- **Cero usuarios en la base**: M1 = 0 válido; M2 = 0 válido; M4 vacío. M3 y M5 siguen no
  disponibles mientras P2 y P7 estén pendientes; una vez habilitados, M3 = `null` → "Sin datos" y
  M5 vacío. Ninguno se muestra como error.
- **Usuarios activos sin usuarios registrados**: se muestra lo que informa la API; esta feature no
  corrige ni relaciona ambos números.
- **`period_key` mal formado**: la API devuelve 200 con `active_users: 0` sin avisar (§6.1). Por eso
  el panel solo genera claves desde selectores y nunca desde texto libre.
- **Semana ISO**: el año ISO puede diferir del calendario (el 2027-01-01 cae en `2026-53`); se
  calcula con ISO 8601.
- **Fecha de la app vs. fecha del admin**: el "día" de actividad es la fecha local del teléfono del
  usuario, no la del administrador (§6.2); se aclara en el bloque.
- **Edad sin dato**: los usuarios sin `age` no entran en ningún rango de M3.
- **Usuario del rango sin días registrados** (M3): queda fuera del cálculo; no cuenta como cero.
- **Valores no numéricos, negativos, no finitos o `labels` y `values` de distinta longitud**:
  respuesta inválida → error del bloque, nunca 0.
- **Conteos recibidos como decimal** (`4.0`): se muestran como enteros (§1).
- **Dos apps sin nombre en el top**: ambas aparecen como "No informado" porque la API no devuelve
  `package_name` (ver Diferencias).
- **Meses sin registros en M5**: la API no devuelve buckets vacíos; solo se muestran los meses
  recibidos y una nota lo aclara.
- **Registros de hoy** (M5, al habilitarse): en los períodos acotados el corte es hoy a las 00:00
  local, inclusive, así que los registros posteriores de hoy no entran; con `all` sí entran
  (FR-033). La nota del bloque lo describe por período, sin generalizar.
- **422 con `detail` en forma de lista o texto**: se normaliza a un mensaje en español (§10).
- **Cambios de filtro durante un reintento o una actualización**: solo cuenta la selección vigente.
- **Cambio de administrador o cierre de sesión con resultados conservados**: se eliminan; el nuevo
  administrador nunca ve resultados del anterior.
- **Rol**: la visibilidad del dashboard no depende del rol; otros cambios de sesión siguen 001.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y estructura**

- **FR-001**: El dashboard MUST estar disponible para `Admin` y `SUPERADMIN` autenticados, protegido
  por la sesión de 001. Sin sesión válida no se muestra contenido ni se consultan los endpoints.
- **FR-002**: El dashboard MUST ubicarse en la ruta `/` dentro del layout de 001, reemplazando la
  pantalla de bienvenida (001 FR-027a), y MUST mostrar las métricas de esta feature en una sección
  "Actividad y uso" que 003 y 004 extienden con sus propias secciones.
- **FR-003**: Cada métrica MUST ser un bloque independiente con su propio estado de carga, éxito,
  vacío, error y reintento. Un fallo de un bloque MUST NOT impedir el uso de los demás.
- **FR-004**: Toda consulta MUST usar el cliente HTTP y el manejo de sesión de 001 (token único,
  errores centralizados, descarte de respuestas obsoletas).
- **FR-005**: La URL base de la API MUST provenir de la configuración por entorno de 001.

**Filtros**

- **FR-006**: Cada filtro MUST vivir en el bloque cuyo endpoint lo admite: período (M2), período
  (M5), rango de edad (M3). M1 y M4 **no** tienen filtros. MUST NOT existir un filtro global que
  parezca afectar bloques que no filtra.
- **FR-007**: Los filtros MUST validarse antes de consultar. Una selección inválida MUST NOT
  generar consulta y MUST explicar el motivo.
- **FR-008**: Al cambiar un filtro, el panel MUST descartar la respuesta en vuelo de la selección
  anterior y MUST NOT mostrar un resultado de otra selección como si fuera el de la actual.
- **FR-009**: Cada bloque MUST mostrar el valor de sus filtros vigentes en texto (período, rango),
  junto al resultado.
- **FR-010**: El panel MUST NOT ofrecer filtros por región, país, fecha libre en M5, ni períodos
  distintos de los del contrato.

**M1 — Usuarios registrados (A1)**

- **FR-011**: M1 MUST consultar `GET /api/admin/analytics/users/total` (sin parámetros) y mostrar
  `total_users` como indicador entero, con unidad "usuarios".
- **FR-012**: Definición: cantidad de filas de `dim_users` (usuarios de la app; los administradores
  no se cuentan). `0` es un total válido; la ausencia o invalidez del campo es error, no 0.

**M2 — Usuarios activos (A2)**

- **FR-013**: M2 MUST consultar `GET /api/admin/analytics/users/active` con `period` ∈ {`day`,
  `week`, `month`, `total`} y, salvo `total`, un `period_key` en el formato exacto del contrato:
  `day` `YYYY-MM-DD`; `week` = año ISO y número de semana ISO 8601 (lunes a domingo, dos dígitos,
  sin `W`), por ejemplo `2026-40`; `month` `YYYY-MM`. `IYYY-IW` es el patrón `to_char` de
  PostgreSQL con el que la API compara; el panel envía el valor ya formateado (`2026-40`).
- **FR-014**: El `period_key` MUST generarse exclusivamente desde selectores de fecha, semana y mes,
  nunca desde texto libre, porque la API no valida el formato.
- **FR-015**: Definición de "activo": usuario distinto (`COUNT(DISTINCT user_id)`) con al menos un
  registro en `fact_user_activity` cuya fecha coincide con el período; en origen, existe el documento
  `activity/{fecha}`. `total` = usuarios con al menos un día de actividad en toda la historia, y
  **no** equivale al total de usuarios registrados. El evento de la app que genera ese registro
  **no está confirmado** (Q6): el panel MUST NOT presentar como verificado que signifique abrir o
  usar efectivamente la app y MUST describirlo como "actividad registrada por la app".
- **FR-016**: El "día" corresponde a la fecha local del teléfono del usuario (la API no aplica zona
  horaria). El bloque MUST aclararlo y MUST NOT convertirlo a la zona del administrador.
- **FR-017**: El panel MUST NOT permitir períodos futuros (según la fecha del navegador) y MUST
  avisar cuando el período incluye hoy (puede estar incompleto hasta la próxima sincronización).
- **FR-018**: La selección inicial MUST ser `total`, que no requiere clave. Los selectores de
  día, semana y mes MUST iniciar en el período actual.
- **FR-019**: El adaptador MUST normalizar la respuesta de `total` (sin `period` ni `period_key`) y
  la de los demás períodos a un mismo resultado, validando que `active_users` sea un entero ≥ 0.
- **FR-020**: Como la API devuelve un único valor, M2 MUST mostrarse como indicador. MUST NOT
  dibujar una serie ni tendencia. La evolución temporal de usuarios activos queda fuera de v1
  (Q5, requisito pospuesto RP-02); se mantiene el indicador del período seleccionado.

**M3 — Tiempo de pantalla por rango de edad (A3) — bloqueada hasta corregir P2**

- **FR-021**: **Definición requerida (D1), con el mismo peso para cada usuario** (Q4). El valor se
  calcula así:
  1. Para cada usuario y cada día con datos, sumar los minutos de **todas** sus apps, sin duplicar
     (un registro usuario-día-app cuenta una sola vez): ese es su total diario.
  2. Calcular el promedio diario de cada usuario: el promedio de sus totales diarios sobre los
     **días con datos registrados** de ese usuario.
  3. Promediar esos promedios diarios entre los usuarios del rango de edad.

  Los usuarios sin días registrados quedan fuera del cálculo y los días ausentes MUST NOT
  convertirse en cero. Para v1 el cálculo usa todo el historial disponible, sin selector temporal,
  y el resultado MUST indicarlo. Unidad: **minutos por usuario por día**.
- **FR-022**: Población: usuarios con `age` entre el mínimo y el máximo, **ambos inclusive**, y con
  al menos un día de uso registrado; los usuarios sin `age` o sin días registrados quedan fuera.
  Hay `null` cuando ningún usuario cumple.
- **FR-023**: M3 MUST consultar `GET /api/admin/analytics/screen-time/age-range?min_age&max_age`
  (enteros ≥ 0, `min_age ≤ max_age`, ambos obligatorios) y leer `avg_minutes`. Mientras el
  endpoint calcule `AVG(minutes_used)` por registro app-día (estado actual verificado en
  `analytics_repository.py`; P2 no está aplicado), el bloque MUST permanecer en el estado "No
  disponible por ahora" de US5.1, MUST NOT consultar el endpoint y MUST NOT mostrar valores, ni con
  la etiqueta correcta ni con otra.
- **FR-024**: El panel MUST NOT aproximar la métrica correcta con conversiones o recálculos en el
  frontend, ni renombrar el cálculo actual para que parezca correcto.
- **FR-025**: La habilitación del bloque MUST ser un cambio deliberado asociado a la versión del
  contrato cerrada (P2), no una detección automática por la forma de la respuesta.
- **FR-026**: Cuando esté habilitado, el selector MUST ofrecer los atajos "10–15" y "16–20" y
  campos de mínimo y máximo (enteros entre 0 y 120, `min ≤ max`). El resultado MUST indicar el
  rango, la leyenda "Todo el historial disponible" y la unidad "min por usuario por día", y
  distinguir `null` ("Sin datos para este rango") de 0.
- **FR-027**: Alcance y ponderación fijados para v1 (Q4): todo el historial disponible, sin
  selector temporal (requisito pospuesto RP-03) y con la fórmula de FR-021, que es la misma que
  expresa la propuesta de contrato P2 (`docs/contrato-apiadmin.md` §5 A3, §6.4 y §13). Esa
  propuesta está pendiente: este requisito no afirma que APIAdmin ya la implemente.

**Ejemplo de cálculo (M3)** — rango 10–15, todo el historial, dos usuarios con distinta cantidad de
días registrados:

| Usuario | Edad | Días con datos | Total diario (suma de sus apps) | Promedio diario |
|---|---|---|---|---|
| Ana | 12 | 2 | 01/10: Instagram 40 + YouTube 20 = 60; 02/10: Instagram 40 = 40 | (60 + 40) / 2 = **50** |
| Bruno | 14 | 4 | 120; 100; 80; 100 (una sola app por día) | 400 / 4 = **100** |
| Carla | 11 | 0 | — | Fuera del cálculo |
| Dante | 17 | — | — | Fuera del rango |
| Eva | sin dato | — | — | Fuera del rango |

**Resultado correcto**: (50 + 100) / 2 = **75 min por usuario por día**. Resultados que NO son
válidos: 83,3 (500 / 6, promedio por par usuario-día: Bruno pesaría más por tener más días), 71,4
(500 / 7, promedio de registros app-día, el cálculo actual de la API) y 62,5 (Ana con días
ausentes como cero sobre los 4 días de Bruno: (25 + 100) / 2).

**M4 — Top 5 de apps (A6)**

- **FR-028**: M4 MUST consultar `GET /api/admin/analytics/apps/top5` (sin parámetros) y mostrar
  barras horizontales con `labels` y `values`, en el orden recibido (mayor a menor promedio,
  desempate por nombre ascendente).
- **FR-029**: Definición v1 (Q2): por `package_name`, `AVG(minutes_used)` sobre los registros
  usuario-día de esa app, de **todo** el historial; es decir, el promedio de minutos por registro
  usuario-día de cada app, que excluye los días sin uso registrado. Unidad: minutos por día de uso.
  El bloque MUST indicar ese alcance en su subtítulo (US4.5). Cada barra MUST mostrar el nombre y
  el valor con unidad.
- **FR-030**: Si hay menos de cinco apps, MUST mostrar las disponibles sin completar con ficticias.
  `labels` vacío → estado vacío. `"sin dato"` se muestra "No informado".
- **FR-031**: M4 MUST NOT calcular porcentajes (`percentages` es `null`) ni ofrecer filtros ni un
  mínimo de usuarios por app en v1 (Q2).

**M5 — Registros por período (A10) — bloqueada hasta corregir P7**

- **FR-032**: Cuando esté habilitado (FR-036), M5 MUST consultar `GET /api/admin/analytics/registration-period` con `period` ∈
  {`last_week`, `last_month`, `last_3_months`, `last_year`, `all`} (por defecto `all`) y el
  encabezado `X-Client-Timezone` con la zona IANA de la sesión de 001. Rótulos: "Última semana
  (7 días)", "Último mes (30 días)", "Últimos 3 meses (90 días)", "Último año (365 días)", "Todo el
  historial".
- **FR-033**: Definición v1 (Q1): cantidad de usuarios por **mes de alta** (`YYYY-MM`); excluye a
  los usuarios sin fecha de alta. Unidad: usuarios. Comportamiento actual verificado en
  `core/timezone.py` y `analytics_repository.py`:
  - Períodos acotados (`last_week` 7 días, `last_month` 30, `last_3_months` 90, `last_year` 365):
    `registered_at >= hoy 00:00 local − N días` y `registered_at <= hoy 00:00 local`. Quedan
    fuera los registros de hoy posteriores a la medianoche; un registro exactamente a las 00:00
    de hoy sí entra.
  - `all`: no aplica límites, así que incluye también los registros de hoy.

  El panel MUST NOT afirmar que todos los registros de hoy quedan excluidos ni aplicar otro
  límite temporal por su cuenta. Si negocio quiere otra regla, es un cambio de APIAdmin (C-M5).
- **FR-034**: Las barras MUST ordenarse cronológicamente, con etiquetas "mes abreviado + año" en
  español, valores enteros y solo los meses recibidos; una nota MUST aclarar que los meses sin
  registros no se muestran.
- **FR-035**: El título MUST decir "Registros por mes de alta" y no "antigüedad de las cuentas":
  v1 muestra registros por período calendario, agrupados por mes de alta (Q1). La distribución por
  antigüedad de las cuentas queda como requisito pospuesto (RP-01).
- **FR-036**: Mientras P7 esté pendiente, M5 MUST permanecer en el estado "No disponible por
  ahora: falta un ajuste para que los registros se cuenten según tu zona horaria", MUST NOT
  consultar el endpoint y MUST NOT mostrar barras ni valores, porque la API puede devolver
  resultados calculados para otra zona horaria. P7 es bloqueante de M5. La habilitación MUST ser un
  cambio deliberado asociado a la versión del contrato que cierre P7 (como FR-025), no una
  detección automática. Si tras P7 los meses siguen agrupándose en UTC, el bloque MUST aclararlo en
  lenguaje simple (por ejemplo, "Los meses se cuentan según el horario universal (UTC)").

**Estados, errores y frescura**

- **FR-037**: Cada bloque MUST distinguir y mostrar de forma diferente: **carga**, **valor** (incluido
  0), **sin datos** (`null`), **vacío** (serie sin elementos), **error** (red, 5xx, respuesta
  inválida) y **no disponible por contrato pendiente** (M3 por P2 y M5 por P7).
- **FR-038**: El adaptador MUST validar la forma y los tipos (enteros ≥ 0, números finitos,
  `labels` y `values` de igual longitud) y tratar `detail` de error como `string` o lista (§10). Una
  respuesta inválida MUST mostrarse como error, nunca como 0 ni vacía.
- **FR-039**: Cada bloque con error MUST ofrecer "Reintentar" que solo repita ese bloque. El
  dashboard MUST ofrecer "Actualizar", que vuelve a consultar los bloques habilitados con los
  filtros actuales. Ninguno dispara el ETL ni promete datos nuevos: APIAdmin puede responder desde
  caché.
- **FR-040**: **[Confirmada — Q3]** El panel MUST conservar únicamente en memoria, durante la
  sesión abierta, el último resultado correcto de cada bloque y filtro. Ante un fallo de conexión,
  ese resultado MUST seguir visible con un aviso de desactualización, su fecha y hora de consulta
  originales y "Reintentar". MUST eliminar todos los resultados conservados al recargar la página,
  cerrar sesión o cambiar de administrador. MUST NOT persistir analíticas en `localStorage`,
  `sessionStorage` ni IndexedDB. MUST NOT mostrar el resultado de un filtro anterior como si
  correspondiera al filtro nuevo: solo puede mostrarse como desactualizado un resultado del mismo
  bloque y la misma selección.
- **FR-041**: El panel MUST distinguir tres conceptos y no confundirlos (ver "Comportamiento sin
  conexión"): (a) **hora de consulta**: cada bloque MUST mostrar "Última consulta: DD/MM/AAAA
  HH:MM" (fecha y hora locales de la última respuesta exitosa de ese bloque, con su filtro);
  (b) **frecuencia del ETL**: MUST mostrar el aviso fijo "Los datos se sincronizan desde la app
  cada 12 horas"; (c) **TTL de caché de APIAdmin** (5 a 15 minutos): MUST NOT mostrarse ni
  mencionarse en la interfaz. La hora de consulta MUST NOT presentarse como hora del ETL, y
  ninguna hora se deduce del cron ni del TTL.
- **FR-042**: 401, vencimiento, 403 y pérdida de red MUST seguir las reglas de 001 (FR-016, FR-017,
  FR-018) y descartar respuestas posteriores a un logout (001 FR-019c).

**Presentación y accesibilidad**

- **FR-043**: Los valores individuales MUST mostrarse como indicadores y las comparaciones o series
  como barras. MUST NOT usarse histogramas, porque ningún endpoint de esta feature devuelve
  intervalos numéricos con frecuencias.
- **FR-044**: Cada visualización MUST identificar la métrica, la unidad y, cuando corresponda, el
  período o rango. Las unidades MUST coincidir con el cálculo real (minutos, usuarios).
- **FR-045**: Cada gráfico MUST ofrecer sus valores como tabla accesible o texto equivalente, con la
  misma unidad y período.
- **FR-046**: Los números MUST formatearse en español: separador de miles y coma decimal; los
  promedios en minutos con hasta un decimal.
- **FR-047**: El diseño MUST usar los tokens de 001 (crema, azul oscuro, celeste), apilarse sin
  desplazamiento horizontal desde 320 px, ser operable por teclado con foco visible y no depender
  solo del color. Los gráficos se construyen sin biblioteca adicional (decisión de `/plan`,
  `research.md` R3).
- **FR-048**: Todos los textos MUST estar en español.
- **FR-049**: Los mensajes de la interfaz MUST ser comprensibles para una persona no técnica y MUST
  NOT nombrar módulos o sistemas internos (APIAdmin, ETL, endpoints, Redis) ni describir detalles
  de caché (TTL, caché). Cuando algo no está disponible, dicen qué pasa y qué puede hacer el
  administrador, sin jerga.

### Key Entities

- **Bloque de analítica**: una métrica con identificador, endpoint, filtros, estado y última
  consulta exitosa.
- **Estado de bloque**: carga, valor, sin datos, vacío, error, desactualizado (con resultado
  conservado) o no disponible por contrato.
- **Selección de filtro**: período (`day|week|month|total` con su clave, o uno de los 5 períodos
  de registros) o rango de edad (`min_age`, `max_age`).
- **Indicador**: valor numérico único con unidad y rótulo.
- **Serie**: lista ordenada de pares etiqueta–valor con unidad (top de apps, registros por mes).
- **Metadatos de consulta**: fecha y hora locales de la última respuesta exitosa del bloque.
- **Resultado conservado**: último resultado correcto de un bloque y una selección de filtro, con su
  fecha y hora de consulta; vive solo en memoria durante la sesión abierta (FR-040).
- **Requisito pospuesto**: requisito de negocio fuera de v1, con identificador `RP-##`, origen y
  condición para retomarlo.

## Contratos confirmados y pendientes

### Por métrica

| Aspecto | M1 | M2 | M3 | M4 | M5 |
|---|---|---|---|---|---|
| Endpoint | `/users/total` | `/users/active` | `/screen-time/age-range` | `/apps/top5` | `/registration-period` |
| Parámetros | — | `period`, `period_key` (salvo `total`) | `min_age`, `max_age` (int ≥0, min ≤ max, inclusivos) | — | `period` (5 valores) + header `X-Client-Timezone` |
| Respuesta [real] | `{"total_users":5}` | `{"period":"week","period_key":"2026-40","active_users":1}`; `total`: `{"active_users":1}` | `{"age_range":"10-15","avg_minutes":null\|número}` | `{"labels":[…],"values":[…],"percentages":null}` | `{"period":"last_year","labels":["2026-09"],"values":[3.0],"percentages":null}` |
| Unidad | usuarios | usuarios | minutos (requerido: por usuario por día) | minutos por día de uso | usuarios por mes de alta |
| Población | filas de `dim_users` | usuarios distintos con actividad en el período | usuarios con `age` en el rango (requerido: y con al menos un día de uso) | registros usuario-día-app de todo el historial | usuarios con `registered_at` dentro del período |
| Ausente | campo faltante = error | `0` es válido | `null` = sin datos | `labels: []` = vacío | `labels: []` = vacío |
| TTL de caché del servidor (no se muestra) | 600 s | 300 s | 600 s | 600 s | 900 s |
| Visualización | indicador | indicador + selector | indicador + selector | barras horizontales | barras temporales |
| Estado | **Confirmado** | **Confirmado** (Q6 pendiente) | **Bloqueada por P2** | **Confirmado** (alcance v1, Q2) | **Bloqueada por P7** (alcance v1, Q1) |

### Pendientes de APIAdmin

Ninguno de estos cambios está aplicado en APIAdmin; esta spec no afirma lo contrario.

| Id | Qué falta | Afecta | Efecto en esta feature |
|---|---|---|---|
| **P2 / D1** | Calcular el promedio con la fórmula de FR-021: total diario por usuario (suma de sus apps), promedio diario por usuario sobre sus días con datos y promedio entre usuarios del rango; sin usuarios sin días ni días ausentes como cero; todo el historial en v1 | M3 | **Bloquea M3**. El bloque queda "No disponible" (FR-023) |
| **P7** | Incluir la zona en la clave de caché y revisar la agrupación mensual en la zona del cliente | M5 | **Bloquea M5** mientras pueda devolver resultados de otra zona horaria. El bloque queda "No disponible" (FR-036) |
| P9 | `response_model` de `/users/active` y tipado de errores | M2 | No bloquea; el adaptador valida |
| P1 | CORS | Todos | **Pendiente** en `APIAdmin/FastApi` (`app/main.py` sin `CORSMiddleware`); bloquea la integración desde el navegador, no las pruebas con API simulada. Falta también el origen de producción |
| (nuevo) | Devolver `package_name` en el top 5 | M4 | No bloquea; se registra como mejora (ver Diferencias) |

### Diferencias detectadas frente a APIAdmin

1. **M3 — cálculo incorrecto**: `average_screen_time_by_age_range` hace `AVG(fap.minutes_used)` por
   fila app-día de `fact_app_usage`; no suma por usuario y día ni promedia primero por usuario
   (FR-021). Ya usa todo el historial, que es el alcance de v1. Cambio de contrato necesario: P2.
2. **M3 — sin tope de edad**: la API valida `ge=0` pero no un máximo. El ETL carga edades `0–120`
   (`transformers.py`), por eso la UI limita a 0–120. Si el negocio quiere otro tope, se acuerda.
3. **M4 — alcance del promedio (confirmado para v1, Q2)**: `AVG(minutes_used)` por app sobre
   registros usuario-día; sin período; sin mínimo de usuarios por app; no cuenta los días sin uso. No
   devuelve `package_name`, así que apps sin `app_label` se funden en "No informado".
4. **M5 — granularidad mensual y UTC**: las barras son mensuales aunque el período sea de 7 días
   (`last_week` puede mostrar uno o dos meses con cuentas parciales); la agrupación usa UTC y la
   clave de caché ignora la zona, por lo que puede devolver el resultado de otra zona (P7, que
   bloquea M5); los períodos acotados cortan en hoy 00:00 local inclusive y `all` incluye hoy
   (FR-033); no devuelve meses vacíos.
5. **M2 — sin serie**: devuelve un único total por consulta; no hay endpoint de evolución (fuera de
   v1, RP-02). Un período mal formado devuelve 0 sin error.
6. **Partición de features**: `docs/features.md` ubicaba A3/A6 en 003; se movieron aquí.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con APIAdmin disponible, los 3 bloques habilitados (M1, M2, M4) muestran su valor
  o su estado correcto (vacío, sin datos o error) en el 100 % de las pruebas con una base con datos
  y con una base sin usuarios.
- **SC-002**: En el 100 % de las pruebas con un bloque forzado a fallar, los demás bloques siguen
  mostrando sus datos y "Reintentar" solo repite el bloque afectado.
- **SC-003**: Tras 20 cambios rápidos de filtro con respuestas desordenadas, el valor visible
  coincide el 100 % de las veces con la última selección.
- **SC-004**: El 100 % de los `period_key` enviados a APIAdmin cumplen el formato del contrato y
  provienen de selectores; ninguna consulta sale con un filtro inválido.
- **SC-005**: Ningún bloque muestra 0 cuando la respuesta es `null`, está ausente o es inválida.
- **SC-006**: Toda visualización muestra métrica, unidad y, cuando corresponda, período o alcance
  ("Todo el historial" también es un alcance), y ninguna unidad contradice el
  cálculo documentado; M3 no muestra ningún valor mientras P2 esté pendiente ni M5 mientras P7
  lo esté.
- **SC-007**: El 100 % de los gráficos tiene tabla o texto equivalente con los mismos valores.
- **SC-008**: El dashboard se usa sin desplazamiento horizontal de la página a 320, 768 y 1280 px y
  todas sus acciones se completan solo con teclado.
- **SC-009**: Ante 401, vencimiento, logout o cambio de administrador, ningún resultado de
  analíticas queda visible ni se restaura con respuestas tardías.
- **SC-010**: Ningún dato de analíticas se encuentra en `localStorage`, `sessionStorage` ni
  IndexedDB tras usar el dashboard, recargar y cerrar sesión.
- **SC-011**: Mientras P2 y P7 estén pendientes, M3 y M5 muestran su estado "No disponible por
  ahora" con un mensaje comprensible en el 100 % de las pruebas y no envían ninguna consulta a su
  endpoint.
- **SC-012**: Una vez habilitado M3, con el conjunto del "Ejemplo de cálculo" el bloque muestra
  75 min por usuario por día y ninguno de los valores inválidos listados (83,3; 71,4; 62,5).
- **SC-013**: Una vez habilitado M5, dos administradores con zonas horarias distintas nunca reciben
  el resultado calculado para la zona del otro.
- **SC-014**: Ningún mensaje de la interfaz de estos bloques nombra módulos internos ni detalles de
  caché.

## Assumptions

- 001 se implementa antes o junto con esta feature; sin su sesión, esta no puede probarse.
- Las pruebas de integración se hacen contra `APIAdmin/FastApi` real con CORS habilitado (P1,
  hoy pendiente). Las pruebas con API simulada no sustituyen esa integración.
- El valor inicial de M2 es `total` porque no exige elegir una fecha arbitraria. Es un default de
  diseño, no una regla de la API.
- Límite de edad 0–120 de M3: toma el rango que valida el ETL; ver Diferencias 2.
- La fecha de "hoy" para impedir períodos futuros y avisar el período en curso es la del
  navegador. La fecha de actividad es la del teléfono del usuario; puede diferir en un día.
- "Actualizar" no garantiza datos más nuevos que el TTL de la caché del servidor.
- El texto "No informado" reemplaza a `"sin dato"` (contrato §1); es un cambio de presentación.
- Los nombres de apps se muestran tal como llegan (`app_label`), sin traducir.
- Las herramientas ya se eligieron en `/plan` (`research.md`): sin biblioteca de gráficos (R3),
  router y cliente de 001 (R1), y Vitest/RTL/MSW/vitest-axe heredadas de 001 (R9 de 002; R5 de
  001), estas últimas sujetas al gate G-TEST de 001.
- M3 y M5 se habilitan en el panel solo cuando P2 y P7, respectivamente, estén aplicados en
  APIAdmin y su versión de contrato esté registrada; hasta entonces las pruebas de su cálculo se
  hacen sobre el conjunto de ejemplo, no contra la API actual.

## Requisitos pospuestos (fuera de v1)

No se simulan ni se aproximan en el frontend. Cada uno conserva su origen para retomarlo.

| Id | Requisito pospuesto | Origen | Qué se necesita para retomarlo |
|---|---|---|---|
| **RP-01** | Distribución de usuarios por antigüedad de las cuentas (por ejemplo, menos de 1 mes, de 1 a 3 meses) | Requisito original de M5 ("usuarios por cantidad de tiempo desde que se registraron … filtrar por rango de tiempo"), lectura (b) de Q1; contrato A10 | Endpoint nuevo en APIAdmin y nueva spec o enmienda de esta |
| **RP-02** | Evolución temporal de usuarios activos (serie, por ejemplo activos por día) | Q5; contrato A2 | Endpoint de serie en APIAdmin; v1 mantiene el indicador del período seleccionado |
| **RP-03** | Selector temporal para el tiempo de pantalla por rango de edad (M3) | Q4; contrato §6.4 | Parámetro de período en el endpoint y catálogo de períodos acordado; v1 usa todo el historial |
| **RP-04** | Filtros o mínimo de usuarios por app en el top 5 (M4) | Q2; contrato A6 | Decisión de negocio y parámetros en el endpoint; v1 usa el cálculo actual sin filtros |

## Preguntas abiertas

- **Q6 — Evento que genera el registro de actividad (M2)**. En origen, "activo" es la existencia
  del documento `activity/{fecha}`. Falta confirmar con el área Android si ese documento se crea
  por abrir la app o por uso efectivo. No bloquea la spec; mientras no esté confirmado, el panel no
  presenta como verificado que signifique abrir o usar la app (FR-015, US2.8).

## Decisiones de clarificación

Sesión del 2026-10-13. Se registran también en `docs/contrato-apiadmin.md` y en la constitution
(Principio VI).

- **Q1 → registros por período calendario.** v1 muestra registros agrupados por mes de alta
  (FR-035). La distribución por antigüedad de las cuentas queda pospuesta como RP-01.
- **Q2 → se mantiene el cálculo actual del top 5.** Promedio de minutos por registro usuario-día de
  cada app, sobre todo el historial y excluyendo días sin uso registrado; el alcance se indica en
  el bloque (FR-029, US4.5). Sin filtros ni mínimo de usuarios (FR-031, RP-04).
- **Q3 → resultados conservados solo en memoria.** Durante la sesión abierta; ante falla de
  conexión siguen visibles con aviso de desactualización y su fecha y hora de consulta originales;
  se eliminan al recargar, cerrar sesión o cambiar de administrador; nunca se muestra el resultado
  de un filtro anterior como si fuera el del nuevo (FR-040).
- **Q4 → mismo peso para cada usuario en M3.** (1) sumar el tiempo de todas las apps por día sin
  duplicar, (2) promediar por usuario sobre sus días con datos, (3) promediar entre los usuarios
  del rango; sin usuarios sin días ni días ausentes como cero; todo el historial en v1 y sin
  selector temporal (FR-021, FR-027, RP-03). La propuesta de contrato P2 se actualizó con la
  misma fórmula y sigue pendiente de implementación.
- **Q5 → evolución de usuarios activos fuera de v1.** Se mantiene el indicador del período
  seleccionado (FR-020, RP-02).
- **Q6 → sin confirmar.** Pendiente con el área Android; no se presenta como verificado que
  "activo" signifique abrir o usar la app.
- **P7 → bloqueante de M5** mientras pueda devolver resultados de otra zona horaria (FR-036).
- **M3 → sigue bloqueada** hasta corregir P2; tiene criterios de estado no disponible y de cálculo
  correcto (US5).
- **Mensajes de la interfaz** en lenguaje comprensible, sin nombres de módulos ni detalles de
  caché (FR-049).
- **Tiempos** diferenciados: TTL de caché, frecuencia del ETL y hora de consulta (FR-041).
