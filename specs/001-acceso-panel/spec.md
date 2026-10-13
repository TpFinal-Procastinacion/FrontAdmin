# Feature Specification: Acceso al Panel Admin

**Feature Branch**: `001-acceso-panel`

**Created**: 2026-10-13 · **Updated**: 2026-10-13 (v2: incorpora obtención de perfil y rol)

**Status**: Draft

**Input**: User description: "001-acceso-panel: ingresar al panel, mantener una sesión válida,
cerrar sesión y navegar por una estructura adaptable a PC y celular. Incluye login, sesión y
expiración, protección de páginas internas, obtención del perfil y rol del administrador
autenticado, estructura visual y navegación, y tratamiento de errores de acceso y conexión."

## Objetivo, alcance y exclusiones

**Objetivo**: que solo administradores con cuenta válida accedan al panel, que la sesión respete
el vencimiento y la validación del servidor, y que todas las features posteriores tengan una
estructura de navegación común, accesible y adaptable.

**Incluye**: pantalla de login; sesión y expiración; protección de páginas internas; obtención del
perfil y rol del administrador autenticado; layout y navegación para PC y celular; tratamiento de
errores de acceso, permiso y conexión; logout.

**Excluye** (features posteriores, ver `docs/features.md`): contenido del dashboard (002–004),
edición del perfil y cambio de contraseña (004, antes 005), gestión de administradores (004, antes 006), registro
público, recuperación de contraseña, renovación de sesión, PWA y funcionamiento offline.

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, III,
  IV, VI, VII y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md`: §1 convenciones, §2 autenticación y zonas
  horarias, §3.1 perfil y rol, §3.2 admin de entorno, §10 errores, §11 frescura de datos, §13.1
  CORS. OpenAPI de referencia: `docs/openapi-apiadmin.json`.
- **Dependencias en APIAdmin**:
  - P1 CORS (contrato §13.1): necesario para probar desde el navegador contra la API real.
    **Pendiente en `APIAdmin/FastApi`**, la instancia objetivo (`uvicorn app.main:app`): su
    `app/main.py` no registra `CORSMiddleware`. La afirmación anterior de "aplicado y verificado
    el 2026-10-13" no tiene respaldo en el código (ver plan, "Dependencias y condiciones").
    No bloquea las pruebas unitarias ni las de API simulada, que no son evidencia de CORS.
  - P6/D5 (contrato §13): bloquear el admin fijo del `.env` en producción. **Condición para
    pasar a producción**: no bloquea el desarrollo ni las pruebas del frontend, pero la feature no
    se considera lista para producción hasta que APIAdmin la cumpla.
- **Features que dependen de esta**: 002 a 004 (layout, sesión, rol y destinos de navegación).

## Comportamiento sin conexión

Requiere conexión con APIAdmin, que puede estar en una red local. No hay login offline. Si se
pierde la conexión durante una sesión abierta, el panel lo informa como **problema de conexión**,
permite reintentar y **no** cierra la sesión. La pérdida de red no prueba que el token sea
inválido. La sesión solo se invalida por vencimiento (`expires_at`), por un 401 del servidor o por
logout.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Iniciar sesión (Priority: P1)

Un administrador abre el panel, ingresa usuario y contraseña y entra al área privada, donde ve su
nombre de usuario y las secciones que corresponden a su rol.

**Why this priority**: sin acceso no existe ninguna otra funcionalidad del panel.

**Independent Test**: con una cuenta activa de `admin_users`, iniciar sesión y verificar el
ingreso. Con una contraseña errónea, verificar el mensaje en el formulario.

**Acceptance Scenarios**:

1. **Login correcto** — **Given** una cuenta activa, **When** envía credenciales correctas,
   **Then** el panel obtiene el perfil, entra al área privada mostrando el `username` y vacía el
   campo de contraseña.
2. **Login incorrecto** — **Given** una contraseña o usuario inválidos (el login responde 401),
   **When** envía, **Then** ve "Usuario o contraseña incorrectos" junto al formulario, permanece
   en el login, se conserva el usuario escrito y se vacía la contraseña. (Si el login responde 200
   y el perfil llega con `is_active=false`, aplica FR-013.)
3. **Campos vacíos** — **Given** usuario o contraseña vacíos, **When** intenta enviar, **Then**
   cada campo vacío muestra "Este campo es obligatorio", no se consulta al servidor y el foco va
   al primer campo con error.
4. **Envío duplicado** — **Given** un login en curso, **When** vuelve a pulsar "Ingresar" o
   presiona Enter, **Then** no se envía una segunda solicitud y se ve el indicador "Ingresando…".
5. **Fallo de red** — **Given** que APIAdmin no responde, **When** envía, **Then** ve "No se pudo
   conectar con el servidor. Reintentá", distinto del mensaje de credenciales, y puede reintentar
   sin volver a escribir el usuario.
6. **Error del servidor** — **Given** una respuesta 5xx, **When** envía, **Then** ve "Error del
   servidor. Reintentá más tarde", sin detalles técnicos.
7. **Mostrar contraseña** — **Given** el campo contraseña, **When** activa el control
   "Mostrar contraseña", **Then** el texto se vuelve visible, el control anuncia su estado
   (mostrar/ocultar) y es operable con teclado. Al enviar o salir, la contraseña vuelve a
   ocultarse y el campo se vacía.

---

### User Story 2 - Proteger páginas internas y respetar la sesión (Priority: P1)

Solo una sesión válida permite ver páginas internas, tanto navegando como escribiendo la URL. El
vencimiento y los rechazos del servidor devuelven al login con un mensaje claro.

**Why this priority**: es la garantía de seguridad del panel.

**Independent Test**: abrir por URL directa una página interna sin sesión; simular vencimiento y
401; simular 403 y pérdida de red.

**Acceptance Scenarios**:

1. **Acceso por URL sin sesión** — **Given** que no hay sesión, **When** abre por URL una página
   interna, **Then** no ve contenido protegido en ningún momento, llega al login y, tras ingresar,
   vuelve a esa página si es una ruta interna del panel.
2. **Restauración de sesión** — **Given** una sesión guardada en la pestaña, **When** se carga o
   recarga una página interna, **Then** se muestra solo un indicador neutral mientras se comprueba
   `expires_at` y se consulta `/me`. El área privada se habilita únicamente si ambas
   comprobaciones son válidas.
3. **Expiración** — **Given** que se alcanzó `expires_at`, **When** navega o se dispara una
   consulta, **Then** se elimina la sesión y llega al login con "Tu sesión expiró. Ingresá
   nuevamente".
4. **401 del servidor** — **Given** una sesión aparentemente vigente, **When** una consulta
   protegida responde 401, **Then** se aplica el mismo cierre y el mismo mensaje.
5. **403** — **Given** una sesión válida, **When** una consulta responde 403, **Then** ve
   "No tenés permiso para esta acción" y la sesión sigue abierta.
6. **Pérdida de red con sesión** — **Given** una sesión válida, **When** una consulta falla por
   red, **Then** ve "Sin conexión con el servidor" con opción de reintentar, sin cerrar la sesión
   ni mostrarla como expirada.
7. **Login con sesión vigente** — **Given** una sesión válida, **When** abre el login, **Then** se
   redirige al área privada.
8. **Restauración con fallo de red o 5xx** — **Given** una sesión guardada y vigente, **When** la
   consulta de `/me` falla por red o error del servidor, **Then** se conserva la credencial, se
   muestra un estado de error con "Reintentar" y "Cerrar sesión", y el área privada **no** se
   habilita hasta que `/me` responda correctamente.

---

### User Story 3 - Navegación según rol (Priority: P1)

La navegación muestra las secciones según el rol obtenido del perfil: un SUPERADMIN ve además el
destino de gestión de administradores.

**Why this priority**: define la estructura sobre la que se montan las features 002–004 y evita
ofrecer opciones que el rol no puede usar.

**Independent Test**: ingresar con una cuenta `Admin` y con la cuenta `SUPERADMIN` y comparar las
entradas del menú.

**Acceptance Scenarios**:

1. **Admin** — **Given** una sesión con rol `Admin`, **When** ve el menú, **Then** no aparece la
   entrada de gestión de administradores.
2. **SUPERADMIN** — **Given** una sesión con rol `SUPERADMIN`, **When** ve el menú, **Then**
   aparece la entrada de gestión de administradores.
3. **Destino no disponible** — **Given** una sección cuya feature aún no existe, **When** aparece
   en el menú, **Then** figura como "Próximamente", no es activable y no lleva a una pantalla rota.
4. **URL directa sin rol** — **Given** una sesión `Admin`, **When** abre por URL el destino de
   gestión de administradores, **Then** ve "No tenés permiso para esta sección", sin contenido
   operativo. La autorización real sigue siendo del servidor.
5. **Perfil no disponible o rol inválido** — **Given** un login exitoso, **When** `/me` responde
   404 o devuelve un `rol` desconocido, **Then** no entra al área privada, se elimina la sesión y
   ve "No se pudo obtener tu perfil de administrador" (FR-011, FR-012).

---

### User Story 4 - Cerrar sesión (Priority: P2)

El administrador termina su sesión desde cualquier página interna.

**Why this priority**: necesario en equipos compartidos, aunque la sesión vence sola a medianoche.

**Independent Test**: con sesión abierta, pulsar "Cerrar sesión" y usar el botón Atrás.

**Acceptance Scenarios**:

1. **Logout** — **Given** una sesión abierta, **When** pulsa "Cerrar sesión", **Then** se eliminan
   del navegador el token y los datos del administrador, llega al login y ve "Cerraste sesión".
2. **Atrás** — **Given** que cerró sesión, **When** usa Atrás, **Then** no ve contenido protegido.
3. **Varias pestañas** — **Given** dos pestañas, cada una con su propia sesión, **When** cierra
   sesión en una, **Then** solo esa pestaña vuelve al login; la otra conserva su sesión hasta su
   propio `expires_at`, un 401 o su propio logout.
4. **Recarga** — **Given** una sesión vigente, **When** recarga la página, **Then** se aplica la
   restauración de US2.2 sin pedir login de nuevo; si `expires_at` ya pasó, va al login con el
   aviso de expiración.
5. **Pestaña nueva sin sesión** — **Given** una sesión abierta en una pestaña, **When** abre el
   panel en una pestaña nueva escribiendo la URL o desde un marcador, **Then** esa pestaña no
   tiene sesión y pide login.
6. **Pestaña que hereda una copia** — **Given** una sesión abierta, **When** el navegador crea una
   pestaña que copia el almacenamiento de sesión (por ejemplo, "Duplicar pestaña" o restaurar una
   pestaña cerrada), **Then** esa pestaña trata la copia como cualquier sesión guardada: aplica la
   restauración de US2.2. Desde ese momento, ambas sesiones son independientes: el logout en una no
   cierra la otra y no hay sincronización entre pestañas.

---

### User Story 5 - Layout adaptable y accesible (Priority: P2)

El área privada tiene una estructura común en PC y celular: identidad del panel, navegación,
usuario y rol, y cerrar sesión.

**Why this priority**: es la base visual de todas las features posteriores.

**Independent Test**: recorrer el área privada en 320, 768 y 1280 px, con mouse, táctil y solo
teclado.

**Acceptance Scenarios**:

1. **PC** — **Given** un ancho de escritorio, **When** ve el área privada, **Then** la navegación
   es una barra lateral visible.
2. **Celular** — **Given** un ancho de celular, **When** ve el área privada, **Then** la navegación
   se abre y cierra con un botón rotulado "Menú", sin desplazamiento horizontal.
3. **Teclado** — **Given** navegación solo con teclado, **When** recorre login y layout, **Then**
   todos los controles se alcanzan en orden lógico, el foco es visible y el menú compacto se
   cierra con Escape y devuelve el foco al botón "Menú".

> El escenario anterior US5.4 ("Última consulta" en el pie) se trasladó a las features 002–004
> (ver "Requisitos destinados a features posteriores").

---

### Edge Cases

- La sesión vence mientras completa un formulario: al enviar se aplica el cierre por 401 o
  vencimiento, con aviso.
- Pasa la medianoche con el panel abierto sin actividad: la sesión se cierra como máximo en la
  siguiente interacción o consulta.
- Reloj del dispositivo desfasado: el servidor es la autoridad. Un 401 cierra la sesión aunque el
  panel crea que sigue vigente.
- Alias de zona horaria del navegador rechazado por la API (por ejemplo `America/Buenos_Aires`,
  contrato §2): se normaliza solo si está en una lista documentada. Si el login responde 422 por
  `timezone`, se muestra "Tu zona horaria no es compatible con el servidor" y no se usa otra zona
  en silencio.
- 422 con `detail` como lista o como texto (contrato §10): siempre se muestra un mensaje legible
  en español.
- Login del admin fijo del `.env` (solo desarrollo/QA, D5): el login responde 200 pero
  `GET /api/admin/admins/me` responde **404** (contrato §3.2). Se rechaza el acceso según FR-012.
- Perfil con `is_active=false`: `GET /me` no valida actividad (verificado en el código). Si el
  perfil llega inactivo, se trata como acceso denegado (FR-013).
- Rol con un valor distinto de `SUPERADMIN` o `Admin`: se deniega el acceso (FR-011).
- Varias consultas devuelven 401 al mismo tiempo: un solo cierre de sesión y un solo mensaje.
- Recarga con sesión ya vencida: no se muestra contenido protegido y se va al login con el aviso
  de expiración (FR-019).
- Dos pestañas con sesiones distintas: el logout o la expiración de una no afecta a la otra.
- Pestaña duplicada o restaurada que hereda una copia de la sesión: se valida como cualquier
  sesión guardada (US4.6); el comportamiento exacto de copia depende del navegador (ver
  `research.md`).
- Datos de sesión guardados corruptos, incompletos o con formato inesperado: se descartan y se
  pide login, sin mostrar contenido protegido.
- Una respuesta de login o de `/me` que llega después de un logout o de un login posterior: se
  ignora y no restaura ni invalida la sesión vigente.

## Requirements *(mandatory)*

### Functional Requirements

**Login**

- **FR-001**: El login MUST pedir `username` y contraseña, ambos obligatorios, validados en el
  panel antes de enviar. No se aplican otras reglas de formato ni de longitud, porque el contrato
  de login no las define (§2).
- **FR-002**: La contraseña MUST estar oculta por defecto y contar con un control accesible para
  mostrarla y ocultarla, con estado anunciado.
- **FR-003**: El panel MUST enviar `username`, `password` y `timezone` (IANA, obtenida del
  navegador) a `POST /api/admin/auth/login` (§2). La verificación contra el hash bcrypt la hace el
  backend. El panel MUST NOT calcular, almacenar ni recibir hashes.
- **FR-004**: El panel MUST normalizar alias de zona horaria solo según una lista documentada y,
  ante un 422 por `timezone`, informarlo como incompatibilidad de zona horaria (§2).
- **FR-005**: Mientras el login está en curso, el panel MUST mostrar "Ingresando…" e impedir
  solicitudes duplicadas.
- **FR-006**: El panel MUST distinguir con mensajes diferentes: credenciales inválidas (401 del
  login), datos inválidos (422), sin conexión (fallo de red) y error del servidor (5xx). Los dos
  últimos permiten reintentar (§10).
- **FR-007**: El mensaje de credenciales inválidas MUST NOT revelar si falló el usuario o la
  contraseña.
- **FR-008**: El panel MUST vaciar y volver a ocultar la contraseña tras cada intento y al
  abandonar el login. MUST NOT persistir contraseñas ni registrar contraseñas o tokens en logs o
  consola (Constitution III).

**Perfil y rol**

- **FR-009**: Tras un login exitoso, el panel MUST obtener el perfil con
  `GET /api/admin/admins/me` antes de mostrar el área privada (§3.1).
- **FR-010**: El rol MUST tomarse del campo `rol` del perfil, con valores `SUPERADMIN` o `Admin`
  (§3.1). MUST NOT deducirse del token.
- **FR-011**: Si `rol` no es exactamente `SUPERADMIN` ni `Admin`, el panel MUST denegar el acceso,
  eliminar la sesión y mostrar "No se pudo obtener tu perfil de administrador". No se asigna
  ningún rol por defecto.
- **FR-012**: Si la obtención del perfil falla tras un login exitoso, el panel MUST no entrar al
  área privada y:
  - ante 401, cerrar la sesión (FR-016);
  - ante **404**, eliminar la sesión y mostrar "No se pudo obtener tu perfil de administrador"
    en el login. Desarrollo y QA usan cuentas de `admin_users`, no el admin de entorno;
  - ante fallo de red o 5xx, mostrar el error con opción de reintentar la obtención del perfil.
- **FR-013**: Si el perfil indica `is_active=false`, el panel MUST cerrar la sesión y mostrar
  "Tu cuenta está desactivada".

**Sesión**

- **FR-014**: El token MUST tratarse como opaco. El vencimiento MUST tomarse solo de `expires_at`
  (epoch ms, §2), sin otra duración y sin renovación automática ni refresh.
- **FR-015**: La credencial de sesión MUST adjuntarse a cada consulta protegida desde un único
  punto centralizado, junto con el manejo de errores (Constitution II).
- **FR-016**: Al alcanzar `expires_at` o ante un 401 en una consulta protegida, el panel MUST
  eliminar la sesión una sola vez y llevar al login con "Tu sesión expiró. Ingresá nuevamente".
- **FR-017**: Ante un 403, el panel MUST informar falta de permiso sin cerrar la sesión. Las
  excepciones de cada endpoint (por ejemplo §3.4) las define la feature que lo usa.
- **FR-018**: Ante un fallo de red con sesión abierta, el panel MUST informar "Sin conexión con el
  servidor", permitir reintentar y MUST NOT cerrar la sesión.
- **FR-019**: La sesión (token, `expires_at` y datos del perfil necesarios) MUST guardarse en el
  almacenamiento de sesión de la pestaña (`sessionStorage`): sobrevive a la recarga mientras no
  venza `expires_at` y cada pestaña tiene su sesión independiente. MUST NOT usarse
  almacenamiento persistente entre pestañas (`localStorage`), cookies, refresh ni sincronización
  entre pestañas. La contraseña nunca se guarda.
- **FR-019a**: Al restaurar una sesión guardada (recarga, pestaña duplicada o restaurada), el
  panel MUST: (1) validar la forma de los datos guardados y descartarlos si son inválidos;
  (2) comprobar `expires_at` y, si venció, eliminar la sesión con el aviso de expiración;
  (3) consultar `/me` y aplicar FR-010 a FR-013. Solo con las tres comprobaciones válidas se
  habilita el área privada.
- **FR-019b**: Si durante la restauración `/me` falla por red o 5xx, el panel MUST conservar la
  credencial vigente, mostrar un estado de error con "Reintentar" y "Cerrar sesión" (este último
  elimina la sesión de la pestaña y lleva al login) y MUST NOT habilitar el área privada hasta
  obtener un perfil válido. No hay reintento automático. Aplica igual al fallo de `/me` tras el
  login (FR-012).
- **FR-019c**: Una respuesta de login o de `/me` iniciada antes de un logout, o anterior a un
  login más reciente, MUST descartarse sin modificar la sesión vigente.
- **FR-020**: La URL base de la API MUST provenir de configuración por entorno (Constitution I).

**Páginas internas**

- **FR-021**: Toda página interna MUST exigir una sesión vigente con perfil obtenido, tanto
  navegando como por URL directa. Sin eso, MUST redirigir al login y, tras ingresar, volver a la
  página solicitada solo si es una ruta interna del panel.
- **FR-022**: Mientras se comprueba la sesión, MUST mostrarse solo un indicador neutral, sin
  contenido protegido.
- **FR-023**: Con sesión vigente, el login MUST redirigir al área privada.

**Logout**

- **FR-024**: "Cerrar sesión" MUST estar disponible en toda página interna. Al usarlo, MUST
  eliminar el token y los datos del administrador de la pestaña actual y llevar al login con
  "Cerraste sesión". Otras pestañas no se ven afectadas, porque sus sesiones son independientes.
- **FR-025**: Tras el logout o el vencimiento, la navegación Atrás MUST NOT mostrar contenido
  protegido.
- **FR-026**: Como la API no ofrece endpoint de logout, el cierre es local y el token sigue siendo
  válido en el servidor hasta `expires_at`. El panel MUST NOT prometer revocación ni simular un
  endpoint inexistente.

**Navegación por rol y layout**

- **FR-027**: La navegación MUST prever estos destinos: Inicio/Dashboard (002–004), Mi perfil (004, antes 005)
  y Gestión de administradores (004, antes 006, solo `SUPERADMIN`). Los destinos no implementados MUST
  mostrarse como "Próximamente", no activables.
- **FR-027a**: El destino por defecto tras el login (ruta `/`) MUST ser una pantalla de bienvenida
  dentro del layout con "Hola, {username}", el rol y un texto que indique que los paneles llegarán
  en próximas versiones. La feature 002 la reemplaza por el dashboard sin cambiar la ruta.
- **FR-028**: La entrada de gestión de administradores MUST mostrarse solo con rol `SUPERADMIN`.
  Su ruta (`/administradores`) MUST quedar reservada en 001: con `SUPERADMIN` muestra una pantalla
  "Próximamente" sin acciones; con otro rol, el acceso por URL MUST mostrar "No tenés permiso
  para esta sección". La entrada de menú sigue no activable hasta 004 (antes 006) (FR-027). Esto no
  reemplaza la autorización del servidor (Constitution III).
- **FR-029**: El layout MUST mostrar la identidad del panel, el `username` y el rol, la navegación
  y "Cerrar sesión". (El pie "Última consulta" se trasladó a 002–004.)
- **FR-030**: En PC, la navegación MUST ser una barra lateral. En celular, un menú compacto con
  botón rotulado, sin desplazamiento horizontal desde 320 px.
- **FR-031**: Login y layout MUST ser operables por teclado, con etiquetas visibles, foco visible,
  cierre del menú compacto con Escape y estados que no dependan solo del color.
- **FR-032**: La identidad visual MUST usar tokens reutilizables: fondo crema, superficies claras,
  texto azul oscuro y acentos celestes/turquesa, con bordes suaves. Toma como referencia al cliente
  sin copiar sus pantallas (Constitution VII).
- **FR-033**: Todos los textos de la interfaz MUST estar en español.

### Requisitos destinados a features posteriores (trazabilidad)

Estos requisitos se identificaron al redactar 001, pero pertenecen a otras features. No forman
parte del alcance de 001.

| Requisito | Destino | Origen |
|---|---|---|
| Excepción del 403 en cambio de contraseña ("contraseña actual incorrecta") | 004 (antes 005-perfil-admin) | Contrato §3.4; v1 FR-012 |
| Edición de email y cambio de contraseña propia | 004 (antes 005-perfil-admin) | Contrato §3.3–§3.4 |
| Mensaje "Cuenta de entorno: perfil no editable" | 004 (antes 005-perfil-admin) | Contrato §3.2 |
| Ocultar acciones sobre la fila del SUPERADMIN y confirmar eliminaciones | 004 (antes 006-gestion-admins) | Contrato §4 |
| Estados carga/vacío/error por tarjeta y descarte de respuestas obsoletas | 002–004 | Contrato §9.3 |
| Conservar en memoria los últimos resultados ante pérdida de red | 002–004 (confirmado: Constitution VI, 002 FR-040) | Constitution VI |
| Indicador "Última consulta: HH:MM" y aviso "Los datos se sincronizan desde la app cada 12 horas", sin presentarlo como hora del ETL | 002–004 (dashboards) | Contrato §11; antes FR-029 y US5.4 de 001 |

### Key Entities

- **Sesión de administrador**: token opaco, tipo de token, vencimiento (`expires_at`) y zona
  horaria usada en el login. No incluye contraseña.
- **Perfil del administrador**: `username`, `rol` (`SUPERADMIN` | `Admin`), `is_active` y los
  demás campos de `AdminResponse` (§3.1). En esta feature solo se usan `username`, `rol` e
  `is_active`.
- **Resultado de acceso**: éxito, o error por credenciales, validación, zona horaria, conexión,
  servidor, permiso o sesión expirada.
- **Destino de navegación**: nombre, rol requerido y disponibilidad (activo o "Próximamente").

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100 % de los logins con credenciales válidas seguidos de un perfil válido
  (`/me` con rol `SUPERADMIN` o `Admin` y cuenta activa) permiten ingresar al área privada.
- **SC-002**: El 100 % de los accesos por URL directa a páginas internas sin sesión terminan en el
  login sin mostrar contenido protegido, verificado en todas las rutas internas existentes.
- **SC-003**: El 100 % de los 401 en consultas protegidas cierran la sesión. Ningún 403 ni fallo
  de red la cierra.
- **SC-004**: Ningún intento de doble envío genera más de una solicitud de login, en 20 intentos
  manuales.
- **SC-005**: Ninguna contraseña aparece en el almacenamiento del navegador, la consola ni los
  logs, y ningún token aparece en la consola ni en los logs. Se verifica inspeccionando el
  navegador tras un login correcto, uno fallido y un logout.
- **SC-006**: La entrada de gestión de administradores aparece en el 100 % de las sesiones
  `SUPERADMIN` y en ninguna sesión `Admin`.
- **SC-007**: Login y layout se usan sin desplazamiento horizontal a 320, 768 y 1280 px, y todas
  sus acciones se completan solo con teclado.
- **SC-008**: Tras el logout, Atrás no muestra contenido protegido en el 100 % de las pruebas.

## Assumptions

- Las reglas de formato de la contraseña solo aplican al crearla o cambiarla (features 004; antes 005/006).
  El login solo exige que no esté vacía (verificado: `LoginRequest` no define longitudes).
- La lista de alias de zona horaria se fija en `/plan`. Mínimo verificado:
  `America/Buenos_Aires` → `America/Argentina/Buenos_Aires`.
- Cerrar la sesión ante `is_active=false` es un default de mínimo privilegio, no una regla de la
  API.
- Desarrollo y QA se prueban con cuentas reales de `admin_users` (SUPERADMIN creado por CLI y
  Admin creados por él); el admin de entorno no sirve para entrar al panel.
- Las pruebas de integración desde el navegador requieren P1 (CORS) en `APIAdmin/FastApi`:
  pendiente (no aplicado ni verificado en esa instancia).
- D5 (bloquear el admin de entorno en producción) es una **condición para producción** que
  resuelve APIAdmin; no bloquea el desarrollo del frontend. En producción el panel solo ve
  credenciales inválidas.
- El momento exacto en que un navegador copia `sessionStorage` a otra pestaña varía según el
  navegador y la forma de apertura; la spec solo exige validar toda sesión heredada (FR-019a).

## Decisiones de clarificación (2026-10-13)

- **Q1 → B**: la sesión vive en `sessionStorage`, sobrevive a la recarga hasta `expires_at` y cada
  pestaña es independiente; el logout limpia solo la pestaña actual (FR-019, FR-024, US4).
- **Q2 → A**: un 404 en `/me` rechaza el acceso, elimina la sesión y muestra "No se pudo obtener tu
  perfil de administrador" (FR-012).
- **FR-011 corregido**: un rol desconocido deniega el acceso; no se asigna `Admin` por defecto.
- **Q3 → A (cuenta inactiva)**: 401 en el login → mensaje genérico de credenciales (FR-007). Login
  200 con `/me` `is_active=false` → "Tu cuenta está desactivada" y se elimina la sesión (FR-013).
  US1.2 ya no promete el mensaje genérico para cuentas inactivas.
- **Q4 → A (destino inicial)**: `/` muestra una bienvenida dentro del layout (FR-027a); 002 la
  reemplaza por el dashboard.
- **Q5 → A (error recuperable)**: la pantalla de error de `/me` ofrece "Reintentar" y "Cerrar
  sesión", sin reintento automático (FR-019b, US2.8).

## Correcciones previas al plan (2026-10-13)

- SC-001: se quitó el límite de 30 segundos; ahora mide que un login válido con perfil válido
  permite ingresar.
- FR-029 y US5.4: el indicador "Última consulta" pasó a 002–004 (tabla de trazabilidad).
- D5: registrado como condición para producción.
- Restauración: se agregaron FR-019a, FR-019b y US2.8 (comprobar `expires_at` y `/me` antes de
  mostrar contenido protegido; ante red o 5xx conservar la credencial y permitir reintentar).
- Pestañas: US4.5 se dividió en pestaña nueva sin sesión (US4.5) y pestaña que hereda una copia
  (US4.6), sin sincronización global ni `localStorage`.
- Respuestas tardías: FR-019c y edge case asociado.

## Correcciones de coherencia (2026-10-13, tras `/speckit-analyze`)

- P1 (CORS): corregido de "aplicado y verificado" a pendiente en `APIAdmin/FastApi`.
- FR-028: se reserva la ruta `/administradores` ("Próximamente" para SUPERADMIN, acceso denegado
  para Admin); no se implementa CRUD (004; antes 006).
- Referencia a la constitution actualizada a v0.2.1; conservación de resultados en memoria
  registrada como confirmada (002 FR-040).
