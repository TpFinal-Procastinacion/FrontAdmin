# Feature Specification: Gestión de Administradores

**Feature Branch**: `006-gestion-admins`
**Created**: 2026-10-14
**Status**: Draft con decisiones del usuario del 2026-10-14 (clarify; sin aprobación del equipo completo). Contratos de los cinco endpoints verificados **por lectura del código** de `APIAdmin/FastApi`, sin ejecución real. Sin decisiones de producto bloqueantes para el plan; permanecen como propuestas sin aprobar las DP indicadas en "Decisiones"
**Input**: User description: "006-gestion-admins: que el SUPERADMIN consulte la lista de administradores y los datos de una cuenta, cree cuentas con rol Admin, edite los campos que permite el contrato y elimine
una cuenta Admin mediante confirmación explícita, en la sección reservada por 001, sin acciones masivas ni gestión de usuarios de la app."

## Objetivo, alcance y exclusiones

**Objetivo**: que el SUPERADMIN administre las cuentas de acceso al panel con datos exactos, confirmaciones claras y resultados que el servidor confirmó, sin que el panel invente reglas, oculte resultados inciertos ni exponga secretos.
Es un módulo de **gestión de cuentas administrativas**; opera sobre la API en tiempo real y no depende del ciclo de 12 horas del ETL de analíticas.

**Incluye** (referencias `§` al contrato `docs/contrato-apiadmin.md`):

| Id | Capacidad | Endpoint | Estado |
|---|---|---|---|
| GA1 | Consultar la lista de administradores | `GET /api/admin/admins` (§4) | Contrato suficiente |
| GA2 | Consultar los datos de una cuenta | `GET /api/admin/admins/{username}` (§4) | Contrato suficiente |
| GA3 | Crear una cuenta con rol `Admin` | `POST /api/admin/admins` (§4) | Contrato suficiente |
| GA4 | Editar email y estado activo/inactivo de una cuenta `Admin` | `PATCH /api/admin/admins/{username}` (§4) | Contrato suficiente |
| GA5 | Eliminar una cuenta `Admin` con confirmación explícita | `DELETE /api/admin/admins/{username}` (§4) | Contrato suficiente |
| GA6 | Restablecer la contraseña de una cuenta `Admin` (acción separada de GA4) | `PATCH /api/admin/admins/{username}` con solo `password` (§4) | Contrato suficiente; incluido por decisión Q-1 (2026-10-14); sin revocación de sesiones existentes |

**Excluye**:
- Edición del perfil propio, del email propio y cambio de la contraseña propia (feature 005; allí `PATCH /me` y `PATCH /me/password`). La protección de la cuenta SUPERADMIN descrita aquí **no** limita esas operaciones.
- Crear SUPERADMIN, cambiar el rol de una cuenta, cambiar `username`, editar o eliminar al SUPERADMIN, y eliminar o desactivar la cuenta propia.
- Restablecer la contraseña del **SUPERADMIN** mediante `/{username}` (su contraseña propia se cambia en 005), recuperación de contraseña por olvido, revocación o cierre remoto de sesiones, registro público y exportaciones.
- Acciones masivas, paginación, filtros y búsqueda (la API no los tiene), y gestión de usuarios de la app (analíticas, 002 a 004).
- Acceso a Firebase, PostgreSQL, Redis o ETL: el panel solo consume APIAdmin por HTTP.

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Organización de features**: seis features (`docs/features.md`); esta es la 006. La 005 gestiona la cuenta propia; esta gestiona a *otros* administradores.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, III, IV, VII y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md` §3.2, §4, §10, §13 (P1, P6/D5), §15; `docs/openapi-apiadmin.json`. Verificado por lectura de `APIAdmin/FastApi/service/app/{routers/admin_router.py, repositories/admin_repository.py, core/security.py, services/auth_service.py, main.py, config.py}`,
  `requirements.txt`, `ETL_Admin/Analitycs/tablaGeneralAdmin.sql` (`admin_users`) y `service/app/cli/create_superadmin.py`. `APIAdmin/Api` no es referencia.
- **Dependencia de 001** (`specs/001-acceso-panel/`, **solo diseñado**): sesión, `adminId`, `rol`, generación, cancelación, protección de rutas, layout, tratamiento de 401/403/red/vencimiento/logout (001 FR-011 a FR-019c, FR-021, FR-024, FR-027, FR-028). **Ruta y permisos reutilizados tal como 001 los define**
  (`contracts/ui-routes.md`, `data-model.md` §5): `/administradores` protegida con `RequireSession` + `RequireRole([SUPERADMIN])`; un `Admin` va a `/acceso-denegado` ("No tenés permiso para esta sección"); la entrada de menú, hoy "Próximamente" y no activable, se activa solo para `SUPERADMIN`. 006 reemplaza el contenido de la ruta
  sin cambiar la ruta ni el control de permisos y **no define otro guard**. No crea otro login, otro almacén de sesión ni otro cliente HTTP.
- **Dependencia de 005** (`specs/005-perfil-admin/`, **solo diseñado**): reutiliza sus cambios compartidos en 001 (`contracts/shared-changes.md` de 005: SP-3, SP-4, SP-5, SP-7) y sus módulos comunes; no los duplica. Lo que 006 necesita **además** (trazabilidad al contrato compartido de 005 y de 001):

  | Id | Necesidad | Trazabilidad | Propietario |
  |---|---|---|---|
  | DG-1 | **Escritura del cliente protegido para `POST`, `PATCH` y `DELETE`** con cuerpo JSON opcional, Bearer, generación, aborto, 401 único y normalización. Amplía SP-3 de 005 (diseñado solo para `PATCH`, con `forbidden: "caller"`); aquí un 403 no cierra la sesión (001 FR-017) y se devuelve al llamador (opción `forbidden: "caller"`, ajustada en el plan de 006 porque FR-019/FR-022/FR-040 distinguen el 403 por objetivo SUPERADMIN del 403 sin permiso) | 005 SP-3; 001 data-model §6 (`requestProtected` solo `GET`) | 001 |
  | DG-2 | **Normalización de errores sin `input`/`msg`/cuerpo crudo** (005 SP-4), también para los 422 de `POST` y `PATCH` que llevan contraseña, y distinción de 409/404/403 por operación | 005 SP-4; 001 data-model §4 | 001 |
  | DG-3 | **Activar la entrada "Administradores"** del menú y reemplazar el contenido de la ruta `/administradores`, sin tocar el guard | 001 FR-027, FR-028; `ui-routes.md` | 001 |
  | DG-4 | `PasswordField` con mostrar/ocultar accesible, valor controlado y `autocomplete` configurable (`new-password`) | 005 SP-5 | 001 |
  | DG-5 | **Política de email compartida** (005 Q-2) importada desde un módulo común; **no se duplica**. La ubicación definitiva (el módulo de 005 o uno compartido) se decide en el plan | 005 `email-policy` | 005/001 |
  | DG-6 | Regla de lint `no-console` extendida a los módulos de gestión | 005 SP-7 | 001 |

  **Inventario real de capacidades antes de proponer cambios**: `FrontAdmin/` no tiene `package.json` ni código de la SPA. Ninguna de las capacidades anteriores **existe hoy en código**: todas están diseñadas en 001 y 005 (y 005 aún no las implementa). Lo diseñado hoy cubre `GET` (001) y `PATCH` (005 SP-3), pero **no** `POST` ni `DELETE`.
  El plan de 006 debe auditar el estado real del código de 001/005 antes de ampliar el cliente (la primera tarea de auditoría) y extender el cliente único en vez de crear otro.
- **Roles**: solo `SUPERADMIN`. Un `Admin` que abre la ruta por URL ve el acceso denegado de 001 **sin** que el panel consulte la lista ni ningún endpoint de gestión.
- **Dependencias externas** (identificadores de 005 reutilizados, ver "Pendientes externos"): P1, P6/D5, PE-1, PE-2, PE-3, PE-4; observaciones nuevas de backend PG-1 a PG-3.

## Comportamiento sin conexión

Requiere conexión con APIAdmin. No hay modo offline ni cola de cambios. La pérdida de red nunca cierra la sesión (001 FR-018) y **no prueba** que una mutación no ocurrió: la respuesta pudo perderse después de que el servidor la procesó (ver FR-029).
Los datos de cuentas viven solo en memoria durante la sesión abierta; no se guardan en el navegador ni se consideran fotografías del ETL. "Actualizar" vuelve a consultar la API.

## Contrato verificado

**Nivel de evidencia.** Todo lo de esta sección está **observado por lectura del código** (`admin_router.py`, `admin_repository.py`, `core/security.py`, `auth_service.py`, `main.py`, `config.py`) y del esquema SQL; **nada fue verificado con pruebas reales** contra APIAdmin. Donde se indica el funcionamiento de FastAPI (orden de validación) es una
inferencia del framework, tampoco ejecutada. La evidencia real se define en el quickstart de 006 (a generar en el plan).

### Autorización (código)

Todas las rutas dependen de `require_admin_session` (token HMAC válido y no vencido; **no consulta la base**). Las cinco operaciones de gestión llaman además a `_require_superadmin(username)`, que **consulta la base en cada solicitud**: la cuenta del token debe existir, tener
`rol = 'SUPERADMIN'` e `is_active = true`; si no, **403** `"Solo el SUPERADMIN puede <acción> admins"`. Por lectura, **el backend respalda el permiso** (un `Admin`, el admin de `.env` o un token de cuenta eliminada no obtienen datos ni efectos), pero **el código de estado no es siempre 403**: como FastAPI valida el cuerpo antes del handler,
un `POST` o `PATCH` con cuerpo inválido de una cuenta sin permisos puede recibir **422** antes de que se verifique el permiso. Lo que debe cumplirse es que una cuenta sin permisos **nunca lea información restringida ni ejecute una mutación** (2xx con datos o con efecto), no un 403 uniforme.

| Aspecto | Observado por lectura del código | Verificado con pruebas reales |
|---|---|---|
| Permiso consultado en la base en cada solicitud | Sí (`_require_superadmin`) | **No** |
| Un `Admin` no lee ni muta (403 con solicitud válida; 422 posible con cuerpo inválido) | Sí | **No** |
| Token de cuenta eliminada o admin de `.env` sin acceso a gestión | Sí (403) | **No** |
| Protección del SUPERADMIN en `PATCH`/`DELETE` (403) | Sí | **No** |
| Desactivar/eliminar no revoca tokens | Sí | **No** |
| Preflight CORS de `POST`/`PATCH`/`DELETE` | Middleware presente; origen sin configurar | **No** |

### `GET /api/admin/admins` → `AdminResponse[]`

Sin parámetros, **sin paginación, filtros ni búsqueda**; `ORDER BY admin_id`; incluye al SUPERADMIN. `AdminResponse`: `admin_id` (int), `username`, `email` (string o `null`), `rol` (`"SUPERADMIN"` o `"Admin"`), `is_active` (bool), `created_by` (int o `null`), `created_at` (int, epoch ms).
Errores: 401; 403 `"Solo el SUPERADMIN puede listar admins"`; 5xx `{"detail":"internal_error"}`.

### `GET /api/admin/admins/{username}` → `AdminResponse`

Errores: 401; 403 (no SUPERADMIN); **404** `"Admin no encontrado"`; 5xx. Es la única forma de verificar una cuenta puntual.

### `POST /api/admin/admins` → 201 `AdminResponse`

- **Cuerpo**: `username` (obligatorio, 3 a 100 caracteres), `email` (opcional, ≤ 255), `password` (obligatoria, 8 a 128 caracteres). **No existe campo de rol**: el repositorio inserta siempre `'Admin'` con `created_by` = el SUPERADMIN; el `SUPERADMIN` solo se crea por CLI (uno solo; índice único en la base).
- **Reservado**: un validador rechaza `username` cuyo valor recortado en minúsculas sea `"me"`. Como `"me"`/`"ME"` ya fallan por longitud mínima, solo se observa con espacios (p. ej. `" me "`). Responde 422 de lista. El panel aplica la misma comprobación (recorte y minúsculas **solo para comparar**; el valor enviado no se transforma).
- **No hay validación de formato** del `username` ni del email, ni se recortan espacios: se guarda tal cual. Por el enrutamiento (`/{username}` es un único segmento), un `username` con `/` no es direccionable y los demás caracteres (`?`, `#`, `%`) dependen de la codificación del cliente y de intermediarios (PG-1; no verificado en ejecución).
- **Unicidad**: `username` y `email` son `UNIQUE` (distinguen mayúsculas). Un duplicado de cualquiera responde **409** `"El username o email ya existe"` **sin indicar cuál**.
- **Errores**: 401; 403; 409; 422 (lista de Pydantic: **incluye `input` con la contraseña enviada**, PE-1); 5xx.
- El hash bcrypt lo genera el servidor (`bcrypt==4.2.0`); el panel nunca lo calcula, recibe ni persiste.

### `PATCH /api/admin/admins/{username}` → `AdminResponse`

- **Cuerpo**: `email` (opcional, ≤ 255), `password` (opcional, 8 a 128; el servidor guarda su hash), `is_active` (opcional, bool). Solo se aplican los campos presentes. **No admite rol ni `username`.**
- **Orden de evaluación** (por el funcionamiento de FastAPI, no ejecutado): 401 del token → **422 de validación del cuerpo** (Pydantic, antes del handler) → 403 (no SUPERADMIN) → 404 (`"Admin no encontrado"`) → **403 `"El SUPERADMIN no se puede editar ni eliminar desde la API"`** si el objetivo es el SUPERADMIN → 422 texto `"No se envio ningun campo para actualizar"` sin campos aplicables → actualización → 409 `"El email ya esta en uso"`. El mismo orden de validación previa rige para `POST`: un cuerpo inválido puede dar 422 incluso a un no SUPERADMIN.
- **Valores `null`**: `{"email": null}` **borra** el email de la cuenta; `{"password": null}` se ignora; `{"is_active": null}` intenta escribir `NULL` en una columna `NOT NULL` y, por lectura, terminaría en **500** sin manejar (PG-3). El panel **nunca** envía `null` ni cadenas vacías.
- **Cuerpos que envía el panel** (siempre solo lo que cambia): edición → `{email}`, `{is_active}` o `{email, is_active}`; restablecimiento de contraseña → `{password}` **solo**. Nunca se combina `password` con otros campos. `is_active` se envía como booleano real: **`false` es un valor válido y debe enviarse** (no se omite por ser "falso"); `true` igual. La política de email es la de 005 y el email no puede quitarse.
- Una carrera (cuenta eliminada entre la comprobación y la actualización) devuelve un resultado vacío que falla la validación de respuesta: 500 (PG-3).

### `DELETE /api/admin/admins/{username}` → 200 `{"deleted": "<username>"}`

Errores: 401; 403 (no SUPERADMIN o objetivo SUPERADMIN); 404 `"Admin no encontrado"`; 5xx. Eliminar es físico (`DELETE`); `created_by` de las cuentas creadas por la eliminada pasa a `NULL` (`ON DELETE SET NULL`).

### Sesiones de cuentas desactivadas o eliminadas (verificado por lectura)

El token es un HMAC sin estado (`username`, `exp`) y `require_admin_session` no consulta la base. Por lo tanto **desactivar o eliminar una cuenta no revoca sus tokens**: quien ya inició sesión conserva el acceso a las **analíticas** y a rutas que no consulten la base hasta `exp`
(próxima medianoche local del login). Lo que sí cambia de inmediato: el **login nuevo** falla con 401 (`is_active` y existencia se validan en `auth_service`), `GET /me` responde 404 si la cuenta se eliminó o `is_active: false` si se desactivó (001 FR-012/FR-013 cierran esa sesión al consultar el perfil)
y las operaciones de gestión devuelven 403 a quien no sea SUPERADMIN activo. **Restablecer la contraseña tampoco cambia el token existente** (mismo mecanismo, PE-2). Limitación registrada como PE-2 y PE-3; el panel **no afirma** que desactivar, eliminar o restablecer revoque el token ni corte de inmediato el acceso a las analíticas.

## Diferencias detectadas

| Diferencia | Efecto |
|---|---|
| 001 reserva `/administradores` y su menú ("Próximamente"), pero **no define** subrutas ni la actualización del contenido; sus documentos aún dicen "004 (antes 006)" | DG-3; la estructura interna de pantallas se define en el plan; los segmentos fijos no deben colisionar con usernames; el guard de 001 se reutiliza sin cambios |
| `requestProtected` de 001 está diseñado como `GET`; 005 solo suma `PATCH` | DG-1: sumar `POST` y `DELETE` al cliente único |
| Desactivar, eliminar o restablecer la contraseña no revoca tokens existentes | PE-2/PE-3; el panel lo advierte **antes** de cada una de esas operaciones, sin prometer cierre de sesiones |
| El backend no valida formato de `username` ni de email y no recorta espacios; un `username` con `/` no es direccionable por `/{username}` y con `?`, `#`, `%` depende de la codificación del cliente e intermediarios (cuenta **posiblemente no gestionable**) | PG-1 (pendiente del backend; validar en el panel no impide crear valores incompatibles desde otros clientes); **DP-3 aprobada**: el panel rechaza `/ ? # %` y el reservado `me` al crear; las cuentas preexistentes se presentan según FR-041 |
| 409 de creación no indica si choca el `username` o el email | PG-2; el panel muestra que el usuario **o** el email pueden estar en uso y ofrece "Comprobar usuario" (solo existencia del `username`) |
| `PATCH` con `null` borra el email o produce 500 | PG-3; el panel nunca envía `null` ni `""`; `is_active: false` sí se envía |
| 422 de `POST` y `PATCH` devuelve `input` con la contraseña enviada | PE-1; el panel lo descarta (FR-025), pero **descartarlo en la interfaz no corrige la exposición de la contraseña en la respuesta del backend**; **bloquea producción** |
| bcrypt (`4.2.0`) considera solo los primeros 72 **bytes** de la contraseña; la API acepta hasta 128 caracteres | PE-4; el panel no trunca; condicional heredado de 005 (aplica a la creación y al restablecimiento) |
| El SUPERADMIN figura en la lista y las operaciones sobre él responden 403 | El panel muestra la fila como protegida, sin acciones; tampoco ofrece restablecer su contraseña (la propia va en 005) |
| La API permite `password` en `PATCH` (restablecer la contraseña de otra cuenta) | **Q-1 resuelta**: incluido como acción separada (GA6) |
| El admin de `.env` (`/me` 404) recibe 403 en gestión | Correcto; el panel no lo ofrece como acceso (001 FR-012, D5) |

## Clarifications

### Session 2026-10-14

- Q: ¿Qué se hace con un 401 durante una mutación? → A: 001 FR-016 cierra la sesión una sola vez; como la autenticación falla antes de procesar, **la mutación no se aplicó**; al ingresar de nuevo el administrador revisa la lista.
- Q: ¿Se repite automáticamente `POST`, `PATCH` o `DELETE`? → A: Nunca; un reintento es una acción nueva del usuario.
- Q: ¿Se informa éxito antes de la confirmación de la API? → A: No; solo tras la respuesta de éxito (201 o 200 con cuerpo válido). Tras una mutación confirmada se vuelve a consultar la lista.
- Q: ¿Qué hace el panel con el SUPERADMIN? → A: lo muestra en la lista como cuenta protegida, sin editar ni eliminar, y no lo ofrece como destino de ninguna acción.
- Q: **Q-1** ¿Se incluye el restablecimiento de la contraseña de cuentas Admin por el SUPERADMIN? → A: **Sí**, como acción **separada** de la edición de email y estado (GA6). Pide nueva contraseña y confirmación (la confirmación es solo del frontend); reutiliza las reglas de contraseña de 005 que aplican; no pide ni envía la contraseña actual del administrador afectado; el `PATCH` lleva únicamente `password`; no se permite sobre el SUPERADMIN mediante `/{username}` (su contraseña propia sigue en 005); antes de confirmar advierte que las sesiones existentes siguen activas hasta el vencimiento del token; no muestra la contraseña tras el éxito ni la guarda en almacenamiento, logs o notificaciones; ante un resultado incierto por error de red no reintenta automáticamente ni intenta verificarlo iniciando sesión con las credenciales de otra cuenta.
- Q: **DP-3** ¿Qué restricciones de `username` aplica el panel al crear? → A: Rechaza `/`, `?`, `#` y `%` y el nombre reservado `me` (comparado sin distinguir mayúsculas y tras recortar, como el backend). **No transforma** el valor ni cambia mayúsculas/minúsculas. PG-1 sigue pendiente del backend: validar en el panel no impide crear valores incompatibles desde otros clientes. Las cuentas preexistentes no gestionables se presentan según FR-041.
- Q: **Email y `PATCH`** → A: se reutiliza la política de 005 (recorte de extremos, formato básico, ≤ 255); el email **no se puede borrar** desde el panel en esta versión; se envían únicamente los campos modificados; `password` se omite cuando no se está restableciendo; nunca `null` ni `""`; `is_active: false` se envía correctamente (`false` es un valor válido).
- Q: **Creación con 409** → A: el mensaje indica que el usuario **o** el email pueden estar en uso; "Comprobar usuario" consulta **únicamente** la existencia del `username`; un 404 en esa consulta **no** permite concluir que el email esté disponible; la creación nunca se repite automáticamente.
- Q: **Desactivación y eliminación** → A: se muestra antes de ambas la limitación de las sesiones existentes; la eliminación indica que es definitiva e identifica la cuenta; nunca se afirma que eliminar o desactivar revoca el token ni corta de inmediato el acceso a las analíticas.
- Q: **Permisos y errores** → A: se distingue lo observado por lectura del código de lo verificado con pruebas reales (nada verificado aún); no se exige 403 para toda solicitud de un Admin (un cuerpo inválido puede dar 422 antes de verificar permisos); la aceptación exige que una cuenta sin permisos nunca lea información restringida ni ejecute una mutación.
- Q: **Dependencias** → A: P1 se registra como "middleware presente; configuración de origen y verificación real pendientes"; P6/D5 y PE-1 bloquean producción; descartar el detalle del 422 en la interfaz no corrige la exposición de la contraseña en la respuesta del backend; PE-2 a PE-4 y PG-1 a PG-3 se conservan con su impacto, sin darse por resueltos.
- Q: **Integración con 001 y 005** → A: DG-1 a DG-6 se mantienen para el plan de 006, con trazabilidad a los contratos compartidos; se audita lo que existe realmente antes de ampliar el cliente; no se duplican cliente HTTP, sesión ni política de email; se reutilizan la ruta y el control de permisos de 001 para Administradores.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Acceso y lista de administradores (Priority: P1)

El SUPERADMIN abre "Administradores" y ve las cuentas administrativas; un Admin no accede.

**Why this priority**: es la base de las demás operaciones y valida la protección de la ruta, la autorización y los estados de la lista.

**Independent Test**: con API real o simulada, abrir la sección como SUPERADMIN y como Admin, con lista vacía de `Admin`, con errores y con sesión que vence.

**Acceptance Scenarios**:

1. **Lista** — **Given** un SUPERADMIN autenticado, **When** abre `/administradores`, **Then** ve carga y luego una fila por cuenta con "Usuario", "Email" (o "Sin email"), "Rol" y "Estado" (Activa/Inactiva), en el orden recibido, con el SUPERADMIN identificado como cuenta protegida y sin acciones sobre ella.
2. **Sin Admin** — **Given** que solo existe el SUPERADMIN, **When** se ve la lista, **Then** muestra esa cuenta protegida y el mensaje "Todavía no creaste administradores" con la acción "Crear administrador"; no es un error.
3. **Admin sin acceso** — **Given** una sesión `Admin`, **When** abre `/administradores` por URL, **Then** ve el acceso denegado de 001 ("No tenés permiso para esta sección") y **no se consulta** `GET /admins` ni ningún endpoint de gestión; la entrada de menú no se muestra.
4. **Datos pertinentes** — **Given** la lista, **When** se lee, **Then** solo se muestran usuario, email, rol y estado: no `admin_id`, `created_by`, `created_at`, hashes, tokens ni otros datos internos (propuesta DP-1, sin aprobar).
5. **Error de consulta** — **Given** red o 5xx, **When** falla la lista, **Then** ve el error con "Reintentar", sin lista parcial ni datos de otra sesión, y la sesión sigue abierta.
6. **403 del servidor** — **Given** un 403 aunque el panel creyera ser SUPERADMIN, **When** llega, **Then** ve "No tenés permiso para esta acción" (001 FR-017) sin cerrar sesión y sin mostrar datos.
7. **Sesión inválida** — **Given** 401 o vencimiento, **When** ocurre, **Then** 001 FR-016 cierra la sesión una sola vez y no queda lista en pantalla.
8. **Sin datos de otra sesión** — **Given** logout y otro login (otro `adminId`), **When** abre la sección, **Then** no ve datos de la sesión anterior.
9. **Actualizar** — **Given** la lista, **When** pulsa "Actualizar", **Then** se vuelve a consultar la API; un fallo conserva la lista previa con aviso de desactualización y "Reintentar".
10. **Cuenta sin permisos en el backend (integración real)** — **Given** el token de un `Admin`, del admin de `.env` o de una cuenta eliminada, **When** se envía a cada endpoint de gestión (solicitud válida y, aparte, con cuerpo inválido), **Then** la respuesta es 403, o 422 por validación previa del cuerpo, y **nunca un 2xx con datos o con efecto**; luego el SUPERADMIN comprueba que no se leyó ni cambió nada. Esta verificación es **real**: las pruebas simuladas no la demuestran.
11. **Cuentas no gestionables en la lista** — **Given** una cuenta preexistente cuyo `username` contiene `/`, `?`, `#` o `%`, **When** se ve la lista, **Then** la fila se muestra completa (usuario, email, rol, estado) sin romper el resto de la lista y con la indicación "Esta cuenta no se puede gestionar desde el panel", sin acciones de detalle, edición, restablecimiento ni eliminación (FR-041).

---

### User Story 2 - Consultar los datos de una cuenta (Priority: P1)

El SUPERADMIN ve el detalle de una cuenta y puede comprobar su estado actual.

**Why this priority**: es la base de la edición y de la verificación de resultados inciertos.

**Independent Test**: abrir el detalle de una cuenta existente, inexistente y de otra sesión.

**Acceptance Scenarios**:

1. **Detalle** — **Given** una cuenta de la lista, **When** la abre, **Then** consulta `GET /admins/{username}` (con el `username` codificado) y muestra usuario, email, rol y estado, con las acciones permitidas para una cuenta `Admin`.
2. **No encontrada** — **Given** una cuenta eliminada por otra vía, **When** la consulta responde 404, **Then** ve "Esa cuenta ya no existe", la lista se actualiza y no se ofrece ninguna acción sobre ella.
3. **SUPERADMIN** — **Given** la cuenta SUPERADMIN, **When** se abre su detalle, **Then** se muestra de solo lectura con la indicación "Cuenta protegida: no se puede editar ni eliminar desde aquí" y sin formularios ni acciones.
4. **Error y sesión** — **Given** red/5xx/401/403, **When** ocurren, **Then** se aplican las reglas de US1.5 a US1.7 al detalle.

---

### User Story 3 - Crear un administrador (Priority: P1)

El SUPERADMIN crea una cuenta con rol `Admin`.

**Why this priority**: es el alta de acceso al panel; exige reglas exactas, secretos bien tratados y resultados confirmados.

**Independent Test**: crear con datos válidos, con username duplicado, reservado, inválido, con email duplicado, con contraseña corta, y con red caída.

**Acceptance Scenarios**:

1. **Formulario** — **Given** "Crear administrador", **When** se muestra, **Then** pide "Usuario", "Email (opcional)", "Contraseña" y "Confirmar contraseña", muestra el rol fijo "Admin" como dato de solo lectura (no hay selector de rol) y las contraseñas están ocultas por defecto con control accesible de mostrar/ocultar.
2. **Creación válida** — **Given** datos válidos, **When** envía y la API responde 201 con el perfil, **Then** muestra "Administrador creado", vuelve a consultar la lista, muestra la cuenta con rol `Admin` y estado Activa, y vacía y oculta los campos de contraseña.
3. **Reglas del username (DP-3 aprobada)** — **Given** un usuario de menos de 3 o más de 100 caracteres, vacío, que contiene `/`, `?`, `#` o `%`, o que es el nombre reservado `me` (recortado y sin distinguir mayúsculas; p. ej. `" me "`), **When** intenta crear, **Then** ve el error asociado al campo y no se consulta al servidor. El valor escrito **no se transforma** ni se cambian sus mayúsculas/minúsculas (`Ana` y `ana` son distintos). No se rechazan por esta decisión otros caracteres (espacios, caracteres de control, `\`): su tratamiento queda como propuesta sin aprobar (DP-3b).
4. **Reglas de la contraseña** — **Given** una contraseña de menos de 8 o más de 128 caracteres, o una confirmación distinta, **When** intenta crear, **Then** ve el error del campo y no se consulta al servidor. La confirmación no se envía y la contraseña no se recorta ni trunca.
5. **Email opcional** — **Given** el email vacío, **When** crea, **Then** el cuerpo **no incluye** `email` (nunca `null` ni `""`); con email, se aplica la política de 005 (recorte de extremos, formato básico, ≤ 255; DG-5) y se envía recortado. La opcionalidad del email al crear es propuesta sin aprobar (DP-4b).
6. **Duplicado (409)** — **Given** un `username` o email ya usado, **When** la API responde 409, **Then** ve "El usuario o el email pueden estar en uso" asociado al formulario (la API no indica cuál), conserva lo escrito **salvo las contraseñas** y ofrece "Comprobar usuario". Esa acción consulta **únicamente** la existencia del `username` (`GET /{username}`): 200 → "Ese usuario ya existe"; 404 → "No existe una cuenta con ese usuario" **sin concluir que el email esté disponible** (el conflicto puede ser el email). La creación **no se repite automáticamente**.
7. **Rechazo (422/400)** — **Given** un 422, **When** llega, **Then** ve el mensaje fijo del panel por campo, **sin** `msg`, `input` ni texto del servidor.
8. **Sin rol de SUPERADMIN** — **Given** cualquier creación, **When** se envía, **Then** el cuerpo no contiene rol y la cuenta resultante es `Admin`; no existe forma de crear SUPERADMIN desde la pantalla.
9. **Envío duplicado** — **Given** una creación en curso, **When** pulsa de nuevo o presiona Enter, **Then** no se emite otra solicitud.
10. **Resultado incierto** — **Given** red, 5xx o un 201 de cuerpo inválido, **When** ocurre, **Then** ve que **no se pudo confirmar** si la cuenta se creó, sin éxito ni repetición automática y con "Comprobar" (`GET /{username}`): 404 → no figura creada **al momento de la comprobación** (puede volver a comprobar antes de reintentar); 200 → figura creada si la lista previa no la tenía; no se repite el `POST` (propuesta DP-5 para el uso de "Comprobar" en resultados inciertos).
11. **Contraseñas** — **Given** cualquier resultado, **When** se inspecciona el navegador, **Then** ninguna contraseña aparece en almacenamiento, URL, consola, logs ni mensajes, y la contraseña no se muestra luego de crear.
12. **Entrega de la contraseña** — **Given** una creación exitosa, **When** se confirma, **Then** el mensaje no repite la contraseña; la entrega de la contraseña a la persona queda fuera del panel.

---

### User Story 4 - Editar una cuenta (Priority: P1)

El SUPERADMIN corrige el email o activa/desactiva una cuenta `Admin`.

**Why this priority**: mantiene las cuentas actualizadas y permite cortar el acceso sin eliminar.

**Independent Test**: editar el email, activar y desactivar, con duplicado, con cuenta inexistente, con SUPERADMIN como objetivo y con red caída.

**Acceptance Scenarios**:

1. **Campos editables** — **Given** una cuenta `Admin`, **When** abre su edición, **Then** puede cambiar "Email" y "Estado" (Activa/Inactiva); usuario y rol se muestran de solo lectura y no hay campo de rol ni de contraseña en este formulario (el restablecimiento de contraseña es una acción separada, US8).
2. **Cambios sin guardar** — **Given** que edita, **When** el valor recortado difiere del guardado, **Then** se indica "Hay cambios sin guardar" y se habilita "Guardar"; **solo se envían los campos que cambiaron** y nunca `password`.
3. **Éxito** — **Given** un cambio válido y un 200 con el perfil, **When** responde, **Then** muestra "Cambios guardados", actualiza la cuenta mostrada y vuelve a consultar la lista.
4. **Email (política de 005)** — **Given** un email vacío, de formato inválido o de más de 255 caracteres, **When** intenta guardar, **Then** ve el error del campo sin consultar al servidor; el email se recorta en los extremos y **no se puede borrar** desde el panel en esta versión (no se envía `null` ni `""`).
5. **Email duplicado (409)** — **Given** otra cuenta con ese email, **When** la API responde 409, **Then** ve "Ese email ya está en uso" asociado al campo y el borrador se conserva.
6. **Desactivar** — **Given** una cuenta Activa, **When** elige Inactiva, **Then** antes de guardar el panel informa que esa persona no podrá iniciar sesión nuevamente y que **las sesiones que ya tenga abiertas pueden seguir activas hasta que venzan**; el cuerpo enviado contiene `is_active: false` (booleano real, **no omitido** por ser falso) y tras el 200 la cuenta figura Inactiva. No se afirma revocación del token ni corte inmediato del acceso a las analíticas (PE-2).
7. **Activar** — **Given** una cuenta Inactiva, **When** la activa y el 200 lo confirma, **Then** el cuerpo contiene `is_active: true` y figura Activa.
8. **Cuenta inexistente (404)** — **Given** una cuenta eliminada por otra vía, **When** guarda y llega 404, **Then** ve "Esa cuenta ya no existe", la lista se actualiza y el borrador se descarta.
9. **SUPERADMIN** — **Given** el SUPERADMIN, **When** se intenta editar por cualquier vía de la interfaz, **Then** no hay formulario; si el servidor respondiera 403 por esa causa, se muestra "Esta cuenta está protegida y no se puede modificar".
10. **Envío duplicado** — **Given** un guardado en curso, **When** pulsa de nuevo o presiona Enter, **Then** no se emite otra solicitud.
11. **Resultado incierto** — **Given** red, 5xx o un 200 de cuerpo inválido, **When** ocurre, **Then** ve que **no se pudo confirmar** el resultado, sin éxito ni repetición automática y con "Comprobar" (`GET /{username}`): si los valores recibidos coinciden con los intentados, se informa que figuran aplicados; si no, el borrador se conserva intacto y el guardado sigue disponible como una operación nueva.
12. **Qué no se envía** — **Given** cualquier guardado, **When** se envía, **Then** el cuerpo contiene solo `email` y/o `is_active`, nunca `password`, rol, `username`, `null` ni `""`.

---

### User Story 5 - Eliminar una cuenta con confirmación (Priority: P1)

El SUPERADMIN elimina una cuenta `Admin` tras confirmar explícitamente cuál.

**Why this priority**: es la operación irreversible; exige identificación clara, cancelación y verificación de resultados inciertos.

**Independent Test**: confirmar, cancelar, eliminar una cuenta inexistente, intentar con el SUPERADMIN y cortar la red.

**Acceptance Scenarios**:

1. **Confirmación explícita** — **Given** la acción "Eliminar" en una cuenta `Admin`, **When** se activa, **Then** aparece un diálogo accesible que **identifica la cuenta** ("¿Eliminar la cuenta «{usuario}»?"), indica que la eliminación es **definitiva** y no se puede deshacer, advierte que **las sesiones que esa persona ya tenga abiertas pueden seguir activas hasta que venzan** y ofrece "Eliminar" y "Cancelar"; no se envía nada antes de confirmar; el foco inicial va a "Cancelar" (propuesta DP-2 para el foco y para no exigir escribir el usuario).
2. **Cancelar** — **Given** el diálogo, **When** cancela, cierra con Escape o fuera del diálogo, **Then** no se envía nada y la lista no cambia.
3. **Éxito** — **Given** la confirmación y un 200 `{"deleted": usuario}` que coincide con la cuenta, **When** responde, **Then** muestra "Administrador eliminado", vuelve a consultar la lista y la cuenta ya no figura.
4. **Sin éxito anticipado** — **Given** el envío en curso, **When** aún no hay respuesta, **Then** no se muestra éxito, los botones quedan bloqueados ("Eliminando…") y no se puede enviar otra vez.
5. **Cuenta inexistente (404)** — **Given** una cuenta ya eliminada, **When** la API responde 404, **Then** ve "Esa cuenta ya no existe" y la lista se actualiza (el objetivo ya no está).
6. **SUPERADMIN** — **Given** el SUPERADMIN o la cuenta propia, **When** se ve la lista, **Then** no existe la acción "Eliminar"; un 403 por esa causa se muestra "Esta cuenta está protegida y no se puede eliminar".
7. **Resultado incierto** — **Given** red o 5xx tras confirmar, **When** ocurre, **Then** ve que **no se pudo confirmar** si se eliminó, sin éxito ni repetición automática y con "Comprobar" (`GET /{username}`): 404 → figura eliminada al momento de la comprobación; 200 → la cuenta sigue existiendo y puede volver a eliminarse con una confirmación nueva.
8. **Efecto sobre sesiones** — **Given** una eliminación confirmada, **When** se muestra el resultado, **Then** el texto no afirma que la persona perdió su sesión abierta ni que se cortó su acceso a las analíticas (PE-2).
9. **Sin acciones masivas** — **Given** la lista, **When** se ve, **Then** no hay selección múltiple ni eliminación en lote.

---

### User Story 6 - Sesión, resultados inciertos y respuestas tardías (Priority: P1)

Las operaciones se mantienen coherentes ante vencimiento, logout y fallos de conexión.

**Why this priority**: protege la integridad de las cuentas (Constitution III) ante carreras y cortes de red.

**Independent Test**: vencimiento durante una mutación, logout con solicitudes en vuelo, 20 operaciones intercaladas y cortes de red.

**Acceptance Scenarios**:

1. **Vencimiento durante una mutación** — **Given** una mutación en curso, **When** llega 401 vigente, **Then** 001 cierra la sesión una sola vez, el formulario y sus contraseñas se limpian y no se muestra éxito ni error de la operación; al volver a ingresar, el administrador revisa la lista (el 401 indica que no se procesó).
2. **Respuesta tardía** — **Given** una operación en vuelo, **When** se cierra la sesión o inicia otra (otra generación o `adminId`), **Then** su respuesta se descarta: no actualiza lista, detalle ni mensajes.
3. **Salir con una solicitud en vuelo** — **Given** una mutación en vuelo de la sesión vigente, **When** el usuario cambia de pantalla, **Then** la solicitud sigue su curso y su respuesta actualiza la lista en memoria sin mostrar mensajes.
4. **Operaciones independientes** — **Given** un error en el formulario de creación, **When** se ve la lista o la edición de otra cuenta, **Then** no cambian; una operación en curso sobre una cuenta no bloquea la lectura de la lista.
5. **Dos solicitudes sobre la misma cuenta** — **Given** una mutación en curso sobre una cuenta, **When** se intenta otra sobre la misma, **Then** se impide hasta que la primera termine.
6. **Fallo de consulta tras una mutación confirmada** — **Given** un éxito confirmado y una reconsulta que falla, **When** ocurre, **Then** se muestra como error del refresco (con la lista previa y aviso), **no** como fallo de la mutación.
7. **Orden de respuestas** — **Given** dos consultas de la lista solapadas, **When** llegan desordenadas, **Then** gana la última iniciada; una respuesta de la lista anterior nunca pisa el resultado de una mutación confirmada posterior.
8. **Limpieza** — **Given** logout, vencimiento o cambio de administrador, **When** ocurren, **Then** se descartan lista, detalle, borradores, contraseñas y resultados; nada se restaura.

---

### User Story 7 - Uso en celular y con teclado (Priority: P2)

La sección se lee y opera a 320, 768 y 1280 px y solo con teclado.

**Why this priority**: Constitution VII exige adaptabilidad y accesibilidad.

**Independent Test**: recorrer lista, formularios y diálogo a 320, 768 y 1280 px y solo con teclado.

**Acceptance Scenarios**:

1. **Celular** — **Given** 320 px, **When** ve la sección, **Then** la lista se presenta apilada (tarjetas) o con desplazamiento solo de su contenedor, sin desplazamiento horizontal de la página.
2. **Teclado** — **Given** navegación solo con teclado, **When** recorre lista, formularios y diálogo, **Then** todo se alcanza en orden lógico con foco visible, el diálogo atrapa el foco, Escape cancela y Enter envía una sola vez.
3. **Errores y estados** — **Given** un error de validación o del servidor, **When** aparece, **Then** se asocia al campo, se anuncia a lectores de pantalla, el foco va al primer campo con error y no depende solo del color; carga, envío, éxito e incierto se anuncian sin mover el foco innecesariamente.
4. **Acciones por fila** — **Given** la lista, **When** se recorre, **Then** cada acción nombra la cuenta ("Editar a {usuario}", "Restablecer contraseña de {usuario}", "Eliminar a {usuario}") para lectores de pantalla.

---

### User Story 8 - Restablecer la contraseña de una cuenta Admin (Priority: P2)

El SUPERADMIN define una contraseña nueva para una cuenta `Admin`, como acción separada de la edición.

**Why this priority**: resuelve un olvido o un acceso comprometido sin recuperación de contraseña; es sensible (secretos, sesiones existentes que siguen vigentes), pero depende de la base de US3 y US4.

**Independent Test**: restablecer con datos válidos, confirmación distinta, contraseña corta o larga, cuenta inexistente, SUPERADMIN como objetivo y red caída.

**Acceptance Scenarios**:

1. **Acción separada** — **Given** una cuenta `Admin`, **When** el SUPERADMIN elige "Restablecer contraseña", **Then** se abre un formulario o diálogo propio, distinto del de edición de email y estado, que identifica la cuenta por su usuario y pide "Contraseña nueva" y "Confirmar contraseña nueva", ocultas por defecto con control accesible de mostrar/ocultar. **No** pide la contraseña actual del administrador afectado.
2. **Reglas de la contraseña** — **Given** una contraseña de menos de 8 o más de 128 caracteres o una confirmación distinta, **When** intenta confirmar, **Then** ve el error del campo y no se consulta al servidor. La confirmación es solo del frontend y no se envía; la contraseña no se recorta, trunca ni transforma (reglas de 005 que aplican: no corresponde "distinta de la actual", porque la actual no se conoce).
3. **Advertencia antes de confirmar** — **Given** el formulario, **When** se muestra la acción final, **Then** el texto, visible **antes** del botón de confirmación, advierte que **las sesiones que esa persona ya tenga abiertas siguen activas hasta que venza su sesión**; el panel no afirma que la contraseña nueva cierre esas sesiones ni que corte el acceso a las analíticas.
4. **Cuerpo mínimo** — **Given** una confirmación válida, **When** se envía, **Then** el `PATCH /{username}` contiene **únicamente** `password`: ni `email`, ni `is_active`, ni la contraseña actual, ni la confirmación.
5. **Éxito** — **Given** un 200 con `AdminResponse` válido para la misma cuenta, **When** responde, **Then** muestra "Contraseña restablecida" (sin repetir ni mostrar la contraseña), vacía y oculta los campos, y vuelve a consultar la lista. La contraseña nunca queda en almacenamiento, logs ni notificaciones.
6. **Error** — **Given** 404, 403 por objetivo SUPERADMIN, 422 o 5xx, **When** llegan, **Then** se muestran los mensajes propios del panel ("Esa cuenta ya no existe", "Esta cuenta está protegida y no se puede modificar", "No se pudo restablecer la contraseña") **sin** `msg`, `input` ni texto del servidor; el 422 no deja la contraseña en pantalla más allá del campo.
7. **SUPERADMIN** — **Given** el SUPERADMIN, **When** se ve su fila o detalle, **Then** no existe la acción "Restablecer contraseña"; su contraseña propia se cambia en 005.
8. **Resultado incierto** — **Given** red, 5xx o un 200 de cuerpo inválido, **When** ocurre, **Then** ve que **no se pudo confirmar** si la contraseña se restableció, sin éxito ni repetición automática. **No** hay "Comprobar" ni verificación posible (la contraseña no es legible) y el panel **no** intenta verificarla iniciando sesión con credenciales de otra cuenta; el texto explica la situación y que el SUPERADMIN puede volver a enviar la acción como una operación nueva (definir la misma contraseña otra vez es seguro).
9. **Envío duplicado y sesión** — **Given** un envío en curso, **When** pulsa de nuevo o presiona Enter, **Then** no se emite otra solicitud; un 401 cierra la sesión una sola vez y limpia los campos sin mostrar éxito ni resultado incierto.

---

### Edge Cases

- **Username con caracteres que pueden romper la ruta** (`/`, `?`, `#`, `%`): se rechazan al crear (DP-3 aprobada); una cuenta preexistente con esos caracteres se presenta según FR-041 y puede no ser gestionable (PG-1). Los espacios, caracteres de control y `\` no se rechazan por esta decisión (DP-3b sin aprobar); se envían codificados.
- **Mayúsculas**: `Ana` y `ana` son cuentas distintas (unicidad y login exactos); el panel no las normaliza.
- **Email igual al guardado tras el recorte**: sin cambios; no se envía.
- **Email vacío al crear**: se omite el campo; la cuenta queda sin email ("Sin email"). Varias cuentas sin email son posibles (`NULL`); `""` no se envía nunca (la restricción única permitiría solo una).
- **Cuenta sin email en edición**: el campo empieza vacío; no se puede guardar vacío ni borrar un email existente; para agregar uno debe ser válido.
- **Desactivar o restablecer la contraseña de una cuenta con sesión abierta**: el efecto es solo sobre el login nuevo y la consulta de perfil (PE-2/PE-3); no hay cierre remoto y el panel lo advierte antes.
- **Eliminar una cuenta que creó a otras**: las cuentas creadas permanecen y su "creada por" pasa a vacío; el panel no lo muestra.
- **Dos pestañas o dos sesiones del SUPERADMIN**: los cambios de una no se reflejan en la otra hasta consultar; un 404/409 por datos viejos se informa y se actualiza la lista.
- **Lista grande**: la API devuelve todo sin paginación; el panel muestra todas las filas con desplazamiento del contenedor, sin límite ni agrupación.
- **Cuenta creada por otra persona mientras se crea la misma**: 409 y "Comprobar usuario" (solo existencia del usuario; un 404 no descarta que el email esté en uso).
- **Cambio de username**: no existe; el panel no lo ofrece.
- **Contraseña con más de 72 bytes UTF-8** (creación y restablecimiento): el servidor acepta hasta 128 caracteres y bcrypt considera solo 72 bytes (PE-4, sin verificar en ejecución); el panel no trunca ni transforma.
- **Eliminar o restablecer la contraseña de la cuenta propia o del SUPERADMIN**: sin acción disponible; el servidor respondería 403.
- **500 por carrera o `null`** (PG-3): se informa como error del servidor con resultado no confirmado (mutación) o con "Reintentar" (consulta); no se repite automáticamente.
- **Resultado de "Comprobar" y solicitudes aún en proceso**: la comprobación refleja el estado en ese momento; una solicitud perdida podría terminar de procesarse después, por lo que el panel recomienda volver a comprobar antes de reintentar.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y estructura**

- **FR-001**: La sección de gestión MUST estar disponible solo para `SUPERADMIN` autenticado, dentro del layout de 001 y en la ruta `/administradores` reservada por 001, tanto desde el menú como por URL directa. Un `Admin` MUST ver el acceso denegado de 001 y el panel MUST NOT consultar ningún endpoint de gestión (001 FR-021, FR-028).
- **FR-002**: El panel MUST reutilizar de 001 la sesión, el `adminId`, la generación, la cancelación, el cliente protegido, la protección de rutas (la ruta `/administradores` y su `RequireRole([SUPERADMIN])` y `/acceso-denegado` tal como los define 001), el layout, los tokens y el tratamiento de 401/403/red/vencimiento/logout, y de 005 sus cambios compartidos y la política de email (DG-1 a DG-6). MUST NOT crear otro login, otro almacén de sesión, otro cliente HTTP, otro guard ni otra política de email, ni usar el admin de `.env` como acceso.
- **FR-003**: El panel MUST ofrecer únicamente las operaciones GA1 a GA6. MUST NOT ofrecer crear SUPERADMIN, cambiar rol o `username`, editar, restablecer la contraseña o eliminar al SUPERADMIN ni a la cuenta propia, acciones masivas, exportaciones, paginación, filtros ni gestión de usuarios de la app. La autorización del backend MUST considerarse la autoridad: el panel solo oculta lo que el servidor rechazaría.
- **FR-004**: La protección del SUPERADMIN en esta feature MUST NOT limitar las operaciones del perfil propio de 005.

**Consulta**

- **FR-005**: La lista MUST consultarse con `GET /api/admin/admins` al abrir la sección, mostrando carga, lista, vacío (solo SUPERADMIN) y error con "Reintentar" como estados distintos, sin datos parciales ni de otra sesión.
- **FR-006**: Cada fila MUST mostrar únicamente "Usuario", "Email" (o "Sin email"), "Rol" y "Estado" (Activa/Inactiva). MUST NOT mostrarse `admin_id`, `created_by`, `created_at`, hashes, tokens ni otros datos internos. El orden es el recibido (propuesta DP-1).
- **FR-007**: El detalle MUST obtenerse con `GET /api/admin/admins/{username}` con el `username` codificado como segmento de ruta. Un 404 MUST mostrarse como "Esa cuenta ya no existe" y actualizar la lista.
- **FR-008**: Las respuestas MUST validarse (`unknown` → cuenta): `username` texto, `email` texto o `null`, `rol` exactamente `SUPERADMIN` o `Admin`, `is_active` booleano, `admin_id` entero; la lista MUST ser un arreglo de cuentas válidas. Un incumplimiento es respuesta inválida: error con "Reintentar", sin datos parciales.
- **FR-009**: El SUPERADMIN MUST mostrarse como cuenta protegida y de solo lectura, sin acciones de edición, restablecimiento de contraseña ni eliminación.

**Creación**

- **FR-010**: El formulario de creación MUST pedir "Usuario" y "Contraseña" (obligatorios), "Confirmar contraseña" (solo cliente, nunca enviada) y "Email" (opcional; DP-4b), y mostrar el rol fijo "Admin" sin posibilidad de elegirlo.
- **FR-011**: Antes de enviar MUST validar: usuario de 3 a 100 caracteres (puntos de código), **sin `/`, `?`, `#` ni `%`** y que no sea el nombre reservado `me` (comparado recortado y sin distinguir mayúsculas; DP-3 aprobada); contraseña de **8 a 128 caracteres**, confirmación igual; email, si se completa, con la política de 005 (recorte de extremos, formato básico, ≤ 255). MUST NOT transformar el usuario ni cambiar sus mayúsculas/minúsculas, y MUST NOT truncar, recortar ni transformar la contraseña. La validación del panel **no corrige PG-1**: otros clientes pueden crear valores incompatibles.
- **FR-012**: El envío MUST emitir `POST /api/admin/admins` con `username`, `password` y, solo si se completó, `email`. MUST NOT enviar rol, confirmación, `null` ni `""`. La cuenta creada MUST tener rol `Admin` (lo garantiza el servidor).
- **FR-013**: Con un 201 de `AdminResponse` válido (rol `Admin`, `username` igual al enviado) el panel MUST mostrar "Administrador creado", vaciar y ocultar las contraseñas y volver a consultar la lista. MUST NOT mostrar éxito antes de esa respuesta ni mostrar la contraseña creada.
- **FR-014**: Los errores de creación MUST mostrarse con textos propios: 409 → "El usuario o el email pueden estar en uso" (la API no indica cuál) con la acción "Comprobar usuario"; 422 → mensaje por campo según `loc` y tipo; 403 → permiso (001 FR-017); otros 4xx → "No se pudo crear la cuenta". Los datos escritos se conservan, salvo las contraseñas. "Comprobar usuario" MUST consultar **únicamente** la existencia del `username` (`GET /{username}`): 200 → "Ese usuario ya existe"; 404 → "No existe una cuenta con ese usuario" y MUST NOT concluir ni afirmar que el email esté disponible. La creación MUST NOT repetirse automáticamente.

**Edición**

- **FR-015**: La edición MUST permitir únicamente `email` y `is_active` de una cuenta `Admin`; usuario y rol son de solo lectura. El restablecimiento de contraseña es una acción **separada** (FR-035 a FR-040) y MUST NOT incluirse en el formulario de edición.
- **FR-016**: El formulario de edición MUST iniciar con los valores de la cuenta, distinguir "sin cambios" de "hay cambios sin guardar" y enviar **únicamente los campos modificados**. El email usa la política de 005 (recorte de extremos, formato básico, ≤ 255) y MUST NOT poder quitarse ni enviarse vacío o `null` en esta versión.
- **FR-017**: El envío MUST emitir `PATCH /api/admin/admins/{username}` con solo `email` y/o `is_active` (booleano real: **`false` es un valor válido y MUST enviarse**, no omitirse). MUST omitir `password` cuando no se está restableciendo y MUST NOT enviar rol, `username`, `null` ni `""`.
- **FR-018**: Con un 200 de `AdminResponse` válido para la misma cuenta el panel MUST mostrar "Cambios guardados", actualizar la cuenta mostrada y volver a consultar la lista. MUST NOT mostrar éxito antes de esa respuesta.
- **FR-019**: Los errores de edición MUST mostrarse con textos propios: 409 → "Ese email ya está en uso"; 404 → "Esa cuenta ya no existe" (descartar borrador y actualizar lista); 403 por objetivo SUPERADMIN → "Esta cuenta está protegida y no se puede modificar"; 422/otros 4xx → "No se pudieron guardar los cambios". El borrador MUST conservarse salvo el 404.
- **FR-020**: Antes de guardar un cambio a Inactiva el panel MUST informar que esa persona no podrá iniciar sesión nuevamente y que las sesiones que ya tenga abiertas pueden seguir activas hasta que venzan. MUST NOT afirmar que desactivar revoca el token ni corta de inmediato el acceso a las analíticas (PE-2). Este aviso previo está aprobado (decisión de desactivación y eliminación); que la desactivación requiera además un diálogo de confirmación propio queda sin decidir (DP-6b; por defecto, no).

**Eliminación**

- **FR-021**: "Eliminar" MUST abrir un diálogo accesible que identifique la cuenta por su usuario, indique que la eliminación es **definitiva**, advierta que las sesiones que esa persona ya tenga abiertas pueden seguir activas hasta que venzan y ofrezca "Eliminar" y "Cancelar" (foco inicial en "Cancelar", DP-2). MUST NOT enviarse nada antes de confirmar; cancelar, Escape o cerrar MUST descartar la acción.
- **FR-022**: La confirmación MUST emitir `DELETE /api/admin/admins/{username}`. Con un 200 `{"deleted": <usuario>}` que coincida con la cuenta, MUST mostrar "Administrador eliminado" y volver a consultar la lista. MUST NOT mostrar éxito antes de esa respuesta. Un 404 MUST mostrarse como "Esa cuenta ya no existe" y actualizar la lista; un 403 por objetivo SUPERADMIN, como "Esta cuenta está protegida y no se puede eliminar".
- **FR-023**: El texto del resultado de una eliminación MUST NOT afirmar que la persona perdió su sesión abierta ni que se cortó su acceso a las analíticas (PE-2); la limitación ya se advirtió antes de confirmar (FR-021).

**Secretos**

- **FR-024**: Las contraseñas (de creación y de restablecimiento) MUST vivir solo en el estado en memoria del formulario; MUST NOT guardarse en `localStorage`, `sessionStorage`, IndexedDB, cookies, URL ni en el estado compartido, ni registrarse en consola, logs, mensajes, **notificaciones** o herramientas de seguimiento. Todos los campos de contraseña MUST estar ocultos por defecto con control accesible de mostrar/ocultar (DG-4).
- **FR-025**: El panel MUST descartar siempre `input`, `msg` y el cuerpo crudo de los `detail` 422 (la API puede devolver allí la contraseña enviada, PE-1), traduciendo por `loc` y tipo a mensajes fijos (DG-2). **Descartarlo en la interfaz no corrige la exposición de la contraseña en la respuesta del backend**, que sigue siendo una dependencia que bloquea producción.
- **FR-026**: Las contraseñas MUST vaciarse y volver a ocultarse al completar la creación o el restablecimiento, al cerrar el formulario o salir de la pantalla, al cerrar sesión, al vencer la sesión y al cambiar de administrador. El panel MUST NOT mostrar `password_hash`, tokens ni otros secretos, ni la contraseña después de un éxito.

**Operaciones, sesión y resultado incierto**

- **FR-027**: Cada operación (consulta de lista, consulta de detalle, creación, edición, restablecimiento de contraseña, eliminación) MUST mantener su propio estado de carga, envío, éxito, error e incertidumbre. Un error o una operación en curso MUST NOT invalidar ni bloquear a las demás, salvo impedir una segunda mutación simultánea sobre **la misma cuenta**.
- **FR-028**: Toda solicitud MUST llevar la generación de sesión y el `adminId` vigentes al iniciarse; una respuesta de otra generación u otro `adminId` MUST descartarse sin actualizar lista, detalle, mensajes ni borradores (001 FR-019c). Un 401 de una generación anterior MUST NOT cerrar la sesión vigente. Una lista solapada MUST resolverse a favor de la última consulta, y una lista anterior MUST NOT sobrescribir el resultado de una mutación confirmada posterior.
- **FR-029**: Si una mutación falla por red, por 5xx o con una respuesta de éxito de cuerpo inválido, el panel MUST declarar que **no pudo confirmar** el resultado, MUST NOT afirmar que no ocurrió, MUST NOT mostrar éxito, MUST NOT repetir `POST`, `PATCH` ni `DELETE` automáticamente y MUST ofrecer "Comprobar" mediante `GET /{username}` salvo en el restablecimiento de contraseña (creación: 404 = no figura creada al momento de la comprobación; 200 = creada si la lista previa no la tenía; edición: coincidencia con lo intentado; eliminación: 404 = figura eliminada). La comprobación refleja el estado en ese momento: una solicitud perdida podría procesarse después, y el panel lo indica. Un reintento manual es una operación nueva y la eliminación pide una confirmación nueva. El restablecimiento de contraseña se rige por FR-039.
- **FR-030**: Un 401 durante una mutación MUST seguir 001 FR-016 sin mostrar éxito ni error de la operación; MUST NOT tratarse como resultado incierto (la autenticación falla antes de procesar). Si el usuario abandona la pantalla con una mutación en vuelo de la sesión vigente, la solicitud MUST seguir y su respuesta MUST actualizar la lista en memoria sin mensajes. Logout, vencimiento y cambio de administrador MUST abortar las solicitudes (`sessionAbortSignal`) y limpiar todo.
- **FR-031**: La lista y el detalle MUST vivir solo en memoria asociados a la sesión y MUST NOT persistirse en el navegador. "Actualizar" MUST volver a consultar la API; ante un fallo MUST conservar la lista previa con aviso de desactualización y "Reintentar".

**Presentación y accesibilidad**

- **FR-032**: El diseño MUST usar los tokens de 001 (crema, azul oscuro, celeste), apilarse sin desplazamiento horizontal desde 320 px (la lista puede desplazarse solo dentro de su contenedor o presentarse como tarjetas) y ser operable por teclado con foco visible y orden lógico (001 FR-030, FR-031).
- **FR-033**: Cada campo MUST tener etiqueta visible; cada error MUST asociarse al campo y anunciarse, con el foco en el primer campo con error tras un rechazo del cliente; los estados (carga, envío, éxito, error, incierto, vacío, sin permiso) MUST NOT depender solo del color; el diálogo de eliminación MUST atrapar el foco y devolverlo al cerrar; las acciones de cada fila MUST nombrar la cuenta.
- **FR-034**: Todos los textos MUST estar en español y ser comprensibles para una persona no técnica; MUST NOT nombrar módulos o sistemas internos (APIAdmin, bcrypt, token, endpoint, Postgres) ni reproducir mensajes del servidor.

**Restablecimiento de contraseña (GA6; decisión Q-1)**

- **FR-035**: El restablecimiento MUST ser una acción **separada** de la edición de email y estado, disponible solo para cuentas `Admin`, que identifique la cuenta por su usuario y pida "Contraseña nueva" y "Confirmar contraseña nueva". MUST NOT pedir ni enviar la contraseña actual del administrador afectado.
- **FR-036**: Antes de enviar MUST validar con las reglas de contraseña de 005 que aplican: nueva de **8 a 128 caracteres** (puntos de código) y confirmación igual. La confirmación es solo del frontend y MUST NOT enviarse. MUST NOT recortar, truncar ni transformar la contraseña. (No aplica "distinta de la actual": la contraseña actual de la cuenta se desconoce.)
- **FR-037**: Antes del botón de confirmación MUST mostrarse una advertencia de que las sesiones que esa persona ya tenga abiertas siguen activas hasta el vencimiento del token. MUST NOT afirmarse que la contraseña nueva cierra esas sesiones ni que corta el acceso a las analíticas (PE-2).
- **FR-038**: La confirmación MUST emitir `PATCH /api/admin/admins/{username}` con **únicamente** `password` (sin `email`, `is_active`, contraseña actual ni confirmación). MUST NOT permitirse sobre el SUPERADMIN mediante `/{username}`; su contraseña propia se cambia en 005. Con un 200 de `AdminResponse` válido para la misma cuenta MUST mostrar "Contraseña restablecida", MUST NOT mostrar ni repetir la contraseña, MUST vaciarla y volver a consultar la lista.
- **FR-039**: Ante red, 5xx o un 200 de cuerpo inválido MUST declarar resultado no confirmado, sin éxito y sin reintento automático, y explicar la situación y que el SUPERADMIN puede volver a enviar la acción como operación nueva. MUST NOT ofrecer "Comprobar" ni intentar verificar la contraseña, y MUST NOT iniciar sesión con credenciales de otra cuenta ni de la cuenta afectada como método de verificación.
- **FR-040**: Los errores del restablecimiento MUST usar textos propios sin `msg`, `input` ni texto del servidor: 404 → "Esa cuenta ya no existe"; 403 por objetivo SUPERADMIN → "Esta cuenta está protegida y no se puede modificar"; 422 y otros 4xx → "No se pudo restablecer la contraseña". La contraseña MUST NOT persistirse en almacenamiento, logs ni notificaciones (FR-024).

**Cuentas preexistentes no gestionables**

- **FR-041**: Una cuenta cuyo `username` contenga `/`, `?`, `#` o `%` (el mismo conjunto que se rechaza al crear) MUST mostrarse en la lista con sus datos (usuario, email, rol, estado) como texto, sin construir ninguna ruta ni solicitud con su `username`, con la indicación "Esta cuenta no se puede gestionar desde el panel" y sin acciones de detalle, edición, restablecimiento ni eliminación. Esto MUST NOT romper ni vaciar el resto de la lista. Si una acción sobre otra cuenta de la lista falla con 404 o 422 inesperado, MUST mostrarse "No se pudo operar con esta cuenta" y actualizar la lista, sin afectar a las demás filas. La presentación es conservadora porque PG-1 no está verificado en ejecución; que `? # %` funcionen con la codificación correcta se comprueba en la integración real.

### Key Entities

- **Cuenta administrativa**: usuario, email o ausencia, rol (`Admin` o `SUPERADMIN`) y estado (activa/inactiva), validada desde `AdminResponse`; vive en memoria. El SUPERADMIN es una cuenta protegida; una cuenta con `username` no direccionable se muestra sin acciones.
- **Lista de administradores**: arreglo completo devuelto por la API, sin paginación, asociado a la sesión.
- **Borrador de creación / de edición / de restablecimiento**: valores en edición; las contraseñas son efímeras y nunca persistidas.
- **Confirmación de eliminación**: diálogo que identifica a la cuenta objetivo; sin ella no se envía nada.
- **Estado de operación**: inactivo, enviando, éxito, error de campo, error general o resultado no confirmado; uno por operación.
- **Identidad de solicitud**: generación de sesión y `adminId` al iniciar una operación; deciden si una respuesta se acepta o se descarta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Un `Admin` que abre la ruta por URL ve el acceso denegado de 001 y el panel no emite ninguna solicitud de gestión en el 100 % de las pruebas; un SUPERADMIN ve la lista con usuario, email, rol y estado y nunca otros datos.
- **SC-002**: Ninguna cuenta SUPERADMIN ofrece acciones de edición, restablecimiento de contraseña o eliminación, y ninguna pantalla permite elegir el rol ni crear un SUPERADMIN, en el 100 % de las pruebas.
- **SC-003**: Ninguna solicitud contiene campos fuera de los declarados (`POST`: `username`, `password`, `email` opcional; `PATCH` de edición: `email` y/o `is_active`; `PATCH` de restablecimiento: solo `password`; `DELETE`: sin cuerpo), ni rol, confirmación, contraseña actual, `null` o `""`; `is_active: false` se envía como `false`; los campos no modificados se omiten; y el `username` se codifica en la ruta, en el 100 % de las pruebas.
- **SC-004**: Un `username` reservado, fuera de 3–100 caracteres o con `/ ? # %`, una contraseña fuera de 8–128, una confirmación distinta y un email inválido se rechazan sin consultar al servidor; un 409 se informa como "el usuario o el email pueden estar en uso" y "Comprobar usuario" consulta solo el `username` sin afirmar nunca que el email esté libre.
- **SC-005**: El éxito de una creación, edición, restablecimiento o eliminación se muestra solo tras la respuesta de éxito válida en el 100 % de las pruebas, y tras ella la lista se vuelve a consultar y refleja el resultado.
- **SC-006**: La eliminación nunca se envía sin el diálogo de confirmación que identifica la cuenta, indica que es definitiva y advierte sobre las sesiones existentes; cancelar, Escape y cerrar no envían nada.
- **SC-007**: Con envío doble (clic o Enter) se emite exactamente una solicitud por operación, ninguna mutación se repite automáticamente y no hay dos mutaciones simultáneas sobre la misma cuenta, en el 100 % de las pruebas.
- **SC-008**: Con red caída, 5xx o éxito de cuerpo inválido en una mutación, el panel declara resultado no confirmado, no cierra la sesión, no repite y ofrece "Comprobar" con la interpretación definida (excepto en el restablecimiento de contraseña, donde no hay verificación ni inicio de sesión con credenciales ajenas), en el 100 % de las pruebas.
- **SC-009**: Un 401 durante una mutación cierra la sesión una sola vez sin mostrar éxito ni resultado incierto, y una respuesta tardía de otra sesión o de otro administrador no modifica lista, detalle ni mensajes, incluidas 20 operaciones intercaladas con logout/login.
- **SC-010**: Ninguna contraseña (ni el `input` de un 422) aparece en almacenamiento, URL, consola, logs, notificaciones, mensajes ni estado compartido, y los campos de contraseña quedan vacíos y ocultos tras completar, cerrar, abandonar, cerrar sesión, vencer o cambiar de administrador.
- **SC-011**: Ningún texto afirma que desactivar, eliminar o restablecer la contraseña revoca el token o corta el acceso a las analíticas, ni nombra sistemas internos o reproduce mensajes del servidor, y no existen acciones masivas, exportaciones ni gestión de usuarios de la app.
- **SC-012**: La sección se usa sin desplazamiento horizontal de la página a 320, 768 y 1280 px, todas sus acciones se completan solo con teclado y cada error se asocia a su campo.
- **SC-013** (integración real): Una cuenta sin permisos (Admin, admin de `.env`, token de cuenta eliminada) **nunca** lee información restringida ni ejecuta una mutación en ninguno de los cinco endpoints: la respuesta es 403, o 422 por validación previa del cuerpo, y el estado verificado después por el SUPERADMIN no cambia. Las pruebas simuladas no sustituyen este criterio.
- **SC-014**: Una cuenta preexistente con `username` no gestionable se muestra sin acciones y sin romper la lista en el 100 % de las pruebas, y ninguna solicitud se construye con ese `username`.

## Assumptions

- 001 y 005 se implementan antes o junto con esta feature; sin su sesión, layout, cliente y cambios compartidos no puede probarse. Los cambios DG-1 a DG-6 son cambios mínimos de diseño aún no aplicados en sus documentos; el plan audita primero el código real de 001/005 antes de ampliar el cliente.
- Las pruebas de integración se hacen contra `APIAdmin/FastApi` real con el origen del panel configurado en CORS (P1) y cuentas descartables creadas por la corrida con limpieza solo de las propias (nunca preexistentes ni el SUPERADMIN) y habilitación explícita; las pruebas con API simulada no las sustituyen.
- La verificación del contrato se hizo leyendo el código; la ejecución real es evidencia pendiente.
- Existe un único SUPERADMIN (índice único; se crea por CLI); la gestión no puede cambiar eso.
- Los textos de mensajes y etiquetas son propuestas de redacción, salvo los heredados de 001 y del contrato.
- Se mantienen tokens, accesibilidad y herramientas de 001/002; esta spec no agrega bibliotecas ni elige tecnología. La estructura interna de pantallas (lista, detalle, formularios) y sus rutas se define en el plan, evitando colisiones con usernames.

## Requisitos pospuestos (fuera de v1)

No se simulan en el frontend. Cada uno conserva su origen.

| Id | Requisito pospuesto | Origen | Qué se necesita para retomarlo |
|---|---|---|---|
| **RP-01** | Revocar o cerrar las sesiones de una cuenta al desactivarla o eliminarla | PE-2; el token no tiene revocación | Mecanismo de revocación o versión de credencial en APIAdmin |
| **RP-02** | Verificar una contraseña restablecida (por ejemplo, comprobar el acceso) | Q-1: sin verificación ni inicio de sesión con credenciales ajenas | Mecanismo de comprobación soportado por la API y decisión de producto |
| **RP-03** | Quitar el email de otra cuenta | Decisión Q: no se permite borrar el email en esta versión; la API lo permite con `null` | Decisión de producto |
| **RP-04** | Paginación, búsqueda y filtros de la lista | La API devuelve todo | Parámetros en APIAdmin |
| **RP-05** | Mostrar fecha de alta o "creada por" | DP-1; no pedido | Decisión de producto |
| **RP-06** | Crear SUPERADMIN, cambiar rol o `username`, editar o restablecer la contraseña del SUPERADMIN mediante `/{username}` | Exclusiones del pedido y protección del backend | Decisión y soporte en la API |
| **RP-07** | Acciones masivas y exportaciones | Exclusión del pedido | Decisión de producto |

## Pendientes externos

Identificadores de 005 reutilizados (PE-1 a PE-4, P1, P6/D5); no se duplican allí. Ninguno se implementa ni se declara resuelto en esta tarea.

| Id | Pendiente | Responsable | Condición de cierre | Bloquea |
|---|---|---|---|---|
| **P1** | CORS de `APIAdmin/FastApi`: **middleware presente; configuración de origen y verificación real pendientes.** `main.py` registra `CORSMiddleware` (`GET, POST, PATCH, DELETE, OPTIONS`; headers `Authorization, Content-Type, X-Client-Timezone`) solo si `CORS_ALLOW_ORIGINS` no está vacío, y por defecto está vacío (ningún origen configurado en los archivos de entorno revisados). Las afirmaciones anteriores de que falta el middleware (contrato §13, spec de 001) son anteriores al código actual | APIAdmin | Origen del panel configurado y preflight real para `POST`, `PATCH` y `DELETE` contra la instancia real | **La integración real** desde el navegador; no las pruebas con mocks |
| **P6/D5** | El admin fijo de `.env` sigue pudiendo iniciar sesión en cualquier entorno (`auth_service` no consulta `environment`); en gestión recibe 403 | APIAdmin | Aplicado y verificado (contrato §13) | **Producción** (no el desarrollo) |
| **PE-1** | Los 422 de `POST` y `PATCH` (incluido el restablecimiento de contraseña) incluyen `input` con la contraseña enviada. **Descartar el detalle en la interfaz no corrige la exposición de la contraseña en la respuesta del backend** | APIAdmin | Respuestas de validación sin el valor de campos secretos, verificadas contra la API real | **Producción**; el panel ya lo descarta y no lo registra (FR-025) |
| **PE-2** | Desactivar, eliminar o restablecer la contraseña de una cuenta no revoca tokens ni sesiones existentes; no hay logout remoto. Impacto específico: la persona afectada conserva su acceso a las analíticas hasta que venza su token | APIAdmin | Decisión y mecanismo de revocación | Limitación documentada y advertida antes de cada operación; RP-01 |
| **PE-3** | Una cuenta inactiva conserva el acceso con tokens ya emitidos (analíticas) y puede editar su email propio; `GET /me` la rechaza vía 001. Impacto: desactivar no corta el uso inmediato del panel | APIAdmin | Verificar `is_active` en la autenticación | Limitación documentada |
| **PE-4** | Contraseñas > 72 **bytes**: bcrypt `4.2.0` considera solo los primeros 72 bytes; la creación y el restablecimiento aceptan hasta 128 caracteres. Impacto: una contraseña larga puede quedar truncada sin aviso | APIAdmin | Verificar en bytes en la integración real y documentar | Informativo; si hay truncamiento silencioso, decidir en clarify si el panel avisa o limita en bytes la contraseña de una cuenta nueva o restablecida |
| **PG-1** | El `username` no tiene validación de formato: un `username` con `/` no es direccionable por `/{username}`, y con `?`, `#` o `%` depende de la codificación del cliente y de intermediarios. Impacto: cuentas creadas desde otros clientes pueden ser no gestionables desde el panel | APIAdmin | Validación de formato del `username` en `POST`; verificación en la integración real | No bloquea (mitigado en el panel al crear, FR-011, y al presentar, FR-041); **validar en el frontend no lo resuelve** |
| **PG-2** | El 409 de creación no indica si choca el `username` o el email. Impacto: el panel no puede decir cuál | APIAdmin | Mensajes diferenciados | No bloquea |
| **PG-3** | `PATCH` con `null` borra el email o termina en 500; una carrera de eliminación responde 500. Impacto: el panel nunca envía `null`; un 500 inesperado se trata como resultado no confirmado | APIAdmin | Validar `null` y resultados vacíos | No bloquea |
| **Autorización** | **Observada por lectura**: `_require_superadmin` consulta la base en cada solicitud; **no verificada con pruebas reales** (Admin, admin de `.env`, token de cuenta eliminada y SUPERADMIN protegido; incluida la validación previa del cuerpo, que puede dar 422 antes del 403) | APIAdmin/QA | Prueba real en cuentas descartables (SC-013) | **La integración real**; las pruebas simuladas no la demuestran |

Qué **bloquea una operación**: ninguna dependencia externa impide implementar las operaciones con mocks. **Bloquean la integración real**: P1 (origen de CORS configurado y preflight de `POST`/`PATCH`/`DELETE`) y la prueba real de autorización (SC-013). **Bloquean producción**: PE-1 (contraseña en las respuestas 422) y P6/D5 (admin de `.env`). PE-2 a PE-4 y PG-1 a PG-3 son limitaciones documentadas que no bloquean, con su impacto específico indicado arriba, y no se dan por resueltas.

## Decisiones

### Confirmadas

Sin aprobación del equipo completo; la spec pasó por `/speckit-clarify` el 2026-10-14 con las decisiones del usuario.

- **Instrucción original (2026-10-14)**: partición en seis features (006 = gestión de otras cuentas; el perfil y la contraseña propios son de 005); solo SUPERADMIN; operaciones de lista, detalle, creación con rol Admin, edición de lo que permita el contrato y eliminación con confirmación explícita; sin SUPERADMIN creable ni rol editable; protección del SUPERADMIN sin limitar a 005;
  sin mostrar hashes ni tokens; contraseñas sin persistencia ni truncado silencioso; no asumir revocación de tokens; confirmación y verificación de resultados inciertos sin repetición automática; sin acciones masivas, exportaciones ni gestión de usuarios de la app; reutilización de 001 y 005.
- **Clarify (2026-10-14)**:
  - **Q-1**: se **incluye** el restablecimiento de contraseña de cuentas `Admin` por el SUPERADMIN (GA6), como acción separada, con nueva contraseña y confirmación local, reglas de contraseña de 005, sin contraseña actual, `PATCH` solo con `password`, no sobre el SUPERADMIN, advertencia previa sobre sesiones existentes, sin mostrar ni guardar la contraseña, y sin reintento automático ni verificación iniciando sesión con credenciales ajenas ante un resultado incierto.
  - **DP-3** (aprobada en su versión acotada): se rechazan `/`, `?`, `#`, `%` y el reservado `me` al crear; sin transformar el valor ni cambiar mayúsculas; PG-1 sigue pendiente del backend; presentación de cuentas no gestionables en FR-041.
  - **Email y `PATCH`**: política de 005; el email no se puede borrar; solo campos modificados; `password` omitido salvo restablecimiento; nunca `null` ni `""`; `is_active: false` se envía.
  - **409 en creación**: "el usuario o el email pueden estar en uso"; "Comprobar usuario" consulta solo el `username`; un 404 no implica email disponible; sin repetición automática.
  - **Desactivación y eliminación**: advertencia de sesiones existentes antes de ambas; la eliminación es definitiva e identifica la cuenta; nunca se afirma revocación ni corte inmediato del acceso a las analíticas.
  - **Permisos y errores**: lectura de código distinguida de pruebas reales; un cuerpo inválido puede dar 422 antes de los permisos; la aceptación exige que una cuenta sin permisos nunca lea ni mute (SC-013).
  - **Dependencias**: P1 = "middleware presente; configuración de origen y verificación real pendientes"; P6/D5 y PE-1 bloquean producción; PE-2 a PE-4 y PG-1 a PG-3 conservados con su impacto.
  - **Integración**: DG-1 a DG-6 con trazabilidad a 001/005; auditoría previa del código real; sin duplicar cliente, sesión ni política de email; ruta y permisos de 001 reutilizados.
- **Heredadas de 001**: ruta `/administradores` reservada con `RequireRole([SUPERADMIN])`, acceso denegado ("No tenés permiso para esta sección") y entrada de menú; 401/vencimiento → login; 403 sin cierre de sesión; descarte de respuestas tardías; sin revocación al cerrar sesión.
- **Heredadas de 005**: email con recorte de extremos y formato básico (Q-2); resultado incierto sin éxito ni repetición; contraseñas sin persistencia; PE-1 a PE-4 y P1.
- **Heredadas del contrato**: §4, §3.2, §10, D5.

### Diferencias con las propuestas originales

- **DP-3**: la propuesta original rechazaba además espacios, caracteres de control y `\`; la decisión aprobada solo cubre `/ ? # %` y el reservado `me`. Lo no aprobado queda como DP-3b.
- **Q-1**: el valor por defecto era **no incluir** el restablecimiento (RP-02); se **incluye** como GA6/US8.
- **DP-4** (parcial): la parte de edición queda aprobada (política de 005, sin borrar el email); la opcionalidad del email al crear queda como DP-4b.
- **DP-6** (parcial): el aviso previo queda aprobado y extendido a la eliminación y al restablecimiento; la ausencia de un diálogo propio para desactivar queda como DP-6b.
- Texto del 409 en la creación (FR-014): pasó de "Ya existe una cuenta con ese usuario o email" a "El usuario o el email pueden estar en uso".

### Propuestas sin aprobar (no bloquean el plan; cada una tiene un valor por defecto conservador)

- **DP-1** — Mostrar solo usuario, email, rol y estado; sin `admin_id`, `created_by` ni `created_at` (RP-05).
- **DP-2** — El diálogo de eliminación lleva el foco inicial a "Cancelar" y no exige escribir el usuario (identifica la cuenta y es definitivo, ya decidido).
- **DP-3b** — Rechazar también espacios, caracteres de control y `\` en el `username` al crear. Por defecto **no se rechazan** (no está aprobado) y se envían codificados.
- **DP-4b** — El email es opcional al crear (la API lo permite) y, si se completa, usa la política de 005.
- **DP-5** — "Comprobar" mediante `GET /{username}` para los resultados inciertos de **crear, editar y eliminar** (para el 409 de la creación ya está decidido).
- **DP-6b** — Desactivar una cuenta no pide un diálogo de confirmación adicional (solo el aviso de FR-020).

### Decisiones abiertas

Ninguna decisión de producto bloquea `/speckit.plan`. Condicional heredado (PE-4): si la verificación real confirma truncamiento silencioso a 72 bytes, decidir si el panel avisa o limita en bytes las contraseñas de cuentas nuevas o restablecidas; no se asume.
