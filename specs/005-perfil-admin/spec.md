# Feature Specification: Perfil del Administrador

**Feature Branch**: `005-perfil-admin`
**Created**: 2026-10-14
**Status**: Draft con decisiones del usuario del 2026-10-14 (clarify; sin aprobación del equipo completo). Contratos de `GET /me`, `PATCH /me` y `PATCH /me/password` verificados por lectura del código, sin ejecución real. Sin decisiones de producto abiertas; queda una condicional (límite de bytes de bcrypt, ver "Decisiones")
**Input**: User description: "005-perfil-admin: que cualquier administrador autenticado (Admin o SUPERADMIN) consulte su propio perfil, modifique su email y cambie su contraseña
proporcionando la actual y la nueva, en una pantalla 'Mi perfil' que reutiliza la sesión, el layout y el cliente de 001."

## Objetivo, alcance y exclusiones

**Objetivo**: que un administrador vea los datos de su propia cuenta, corrija su email y cambie su contraseña de forma segura, con mensajes claros, sin que el panel invente reglas,
filtre secretos ni afirme resultados que el servidor no confirmó. Es un módulo de **autogestión de la cuenta propia**.

**Incluye** (referencias `§` al contrato `docs/contrato-apiadmin.md`):

| Id | Capacidad | Endpoint | Estado |
|---|---|---|---|
| PF1 | Consultar el perfil propio | `GET /api/admin/admins/me` (§3.1) | Contrato suficiente |
| PF2 | Modificar el email propio | `PATCH /api/admin/admins/me` (§3.3) | Contrato suficiente; el panel es más estricto que el backend (email obligatorio y con formato básico; ver "Diferencias detectadas") |
| PF3 | Cambiar la contraseña propia | `PATCH /api/admin/admins/me/password` (§3.4) | Contrato suficiente; tras un éxito confirmado se hace un **cierre de sesión local** (no una revocación) |

**Excluye**:
- Gestión de otras cuentas, creación, listado, edición o eliminación de administradores (feature 006).
- Cambio de rol o de `username`, activar o desactivar la cuenta, eliminación propia, registro público y recuperación de contraseña.
- Renovación de sesión, revocación de sesiones, cierre remoto y cualquier funcionalidad que la API no soporte (Constitution IV).
- Analíticas (002 a 004).

## Área responsable y dependencias

- **Área**: C — Notificaciones + Admin.
- **Organización de features**: seis features (`docs/features.md`); esta es la 005. El feature 006 gestiona a *otros* administradores y no comparte pantalla ni formularios con esta.
- **Constitution**: `.specify/memory/constitution.md` (v0.2.1, borrador), Principios I, II, III, IV, VII y VIII.
- **Contrato externo**: `docs/contrato-apiadmin.md` §1, §3, §10, §13 (P6/D5), §15; `docs/openapi-apiadmin.json`. Verificado por lectura de `APIAdmin/FastApi/service/app/routers/admin_router.py`,
  `repositories/admin_repository.py`, `core/security.py`, `services/auth_service.py`, `main.py`, `requirements.txt` y `ETL_Admin/Analitycs/tablaGeneralAdmin.sql` (`admin_users`).
  `APIAdmin/Api` no es referencia.
- **Dependencia de 001** (`specs/001-acceso-panel/`, **solo diseñado, no implementado**; no se asume su implementación): sesión, identidad, generación, cancelación, protección de rutas, layout, tokens,
  perfil autenticado y manejo de errores (001 FR-009 a FR-019c, FR-021 a FR-029). Esta feature **no** crea otro login, otro almacenamiento de sesión ni otro cliente HTTP. Lo que 001 todavía no define y 005 necesita
  se registra como cambio mínimo en 001:

  | Id | Necesidad | Estado en el diseño de 001 | Propietario |
  |---|---|---|---|
  | DEP-1 | **Ruta** de "Mi perfil": 001 prevé el destino (FR-027, "Próximamente") pero **no define su ruta** en `contracts/ui-routes.md` ni en `data-model.md` §5 | Falta. **Ruta confirmada: `/perfil`**, protegida con `RequireSession` y ambos roles, junto a `/administradores`; la entrada de menú pasa de "Próximamente" a activa. Pendiente de aplicar en los documentos de 001 | 001 |
  | DEP-2 | **Perfil compartido actualizable**: `AdminProfile` en memoria (`data-model.md` §3) y snapshot sin perfil completo | Falta lectura del perfil y una operación para aplicar un perfil nuevo con guarda de generación, reaplicando FR-010 a FR-013 | 001 |
  | DEP-3 | **Cliente protegido con `PATCH` y cuerpo JSON**: `requestProtected` está diseñado como `GET` | Falta; debe conservar Bearer, generación, aborto, 401 único y normalización de errores, y permitir que el llamador procese un 403 como error de campo (001 FR-017 delega esa excepción) | 001 |
  | DEP-4 | **Normalización de `detail`** (§10) | Debe descartar `input` y no exponer `msg` crudo (ver "Contrato verificado": el 422 de contraseña devuelve la contraseña enviada) | 001 |
  | DEP-5 | Campo de contraseña con mostrar/ocultar accesible (001 FR-002) | Reutilizable | 001 |
  | DEP-6 | **Cierre local con aviso** tras cambiar la contraseña: motivo de cierre `passwordChanged` y aviso en el login "Cambiaste tu contraseña. Ingresá nuevamente" (el logout de 001 FR-024 hoy muestra solo "Cerraste sesión") | Falta; requerido por la decisión Q-1 = B | 001 |

- **Roles**: `Admin` y `SUPERADMIN` por igual. La identidad que opera el servidor sale del token (`username`); el panel no envía `username` ni `admin_id` en estas operaciones.
- **Dependencias externas** (registradas, no implementadas aquí): PE-1 a PE-4 (ver "Pendientes externos"; PE-1 **bloquea producción**), P1 (CORS en `APIAdmin/FastApi`, sin verificar, incluido `PATCH`) y P6/D5 (admin de `.env` solo en desarrollo/QA).

## Comportamiento sin conexión

Requiere conexión con APIAdmin. No hay modo offline ni cola de cambios. La pérdida de red nunca cierra la sesión (001 FR-018) y **no prueba** que una modificación no ocurrió: la respuesta pudo perderse
después de que el servidor la procesó (ver FR-029). Los datos del perfil viven solo en memoria durante la sesión abierta; el email y las contraseñas no se guardan en el navegador (001 FR-019 solo
persiste credencial, `expires_at`, zona horaria y `username`/`rol`).

## Contrato verificado

### `GET /api/admin/admins/me` → `AdminResponse` (§3.1)

| Campo | Tipo | Notas |
|---|---|---|
| `admin_id` | entero | identidad interna; no se muestra |
| `username` | texto | no editable |
| `email` | texto o `null` | editable por `PATCH /me`; `null` = sin email |
| `rol` | `"SUPERADMIN"` \| `"Admin"` | no editable; se valida con mayúsculas exactas (001 FR-010) |
| `is_active` | booleano | `false` → 001 FR-013 (cierra sesión); no se muestra |
| `created_by` | entero o `null` | referencia interna a otra cuenta; no se muestra |
| `created_at` | entero, epoch ms | no se muestra (no forma parte de los campos visibles confirmados) |

Errores: 401 (`"No autenticado o sesión expirada"`) → 001 FR-016; **404** (`"Esta cuenta no esta en la base de datos (admin fijo del .env)"`, también para una cuenta eliminada con token aún
vigente) → 001 FR-012 (rechazo); 5xx (`{"detail":"internal_error"}`) y red → error con reintento. No hay `403` en este endpoint.

### `PATCH /api/admin/admins/me` (§3.3)

- **Cuerpo**: `{ "email": string | null }`, `email` con máximo **255** caracteres. La API **no valida el formato** del email ni recorta espacios. **El panel solo envía `{ "email": <texto recortado, no vacío, con formato básico válido> }`: nunca `null` ni `""`** (decisión Q-2).
- **Éxito**: 200 con `AdminResponse` completo y actualizado: **no hace falta volver a consultar** el perfil para obtener el resultado.
- **Semántica observada (por lectura)**: el servidor actualiza solo los campos presentes en el cuerpo; `{"email": null}` **borra** el email (queda `NULL`); un cuerpo `{}` responde 422 con `detail` texto
  ("No se envio ningun campo para actualizar"); una cadena vacía `""` se guardaría como `""` y, por la restricción `UNIQUE` de `email`, solo una cuenta podría tenerla (el panel nunca debe enviar `""`).
- **Unicidad**: `email` es `UNIQUE` (distingue mayúsculas); un duplicado responde **409** `"El email ya esta en uso"`.
- **Errores**: 400 (admin de `.env`: `"Esta cuenta no esta en la base de datos (admin fijo del .env)"`), 401, 409, 422 (`detail` lista de Pydantic si excede 255; texto si el cuerpo viene vacío), 5xx.
  El contrato no documenta 403 ni 404 para este endpoint.
- La operación **no** toca `username`, `rol`, `is_active` ni `created_*`: `UpdateMeRequest` solo declara `email` y el repositorio solo permite `email`, `password_hash` e `is_active`.

### `PATCH /api/admin/admins/me/password` (§3.4)

- **Cuerpo**: `{ "current_password": string (1..128), "new_password": string (8..128) }`. No existe campo de confirmación: **no se envía**. No hay otras reglas de composición
  (mayúsculas, números, símbolos): no se inventan.
- **Éxito**: 200 `{"updated": "<username>"}`. No devuelve perfil ni token nuevo.
- **Errores** (orden de evaluación del servidor): 400 admin de `.env`; **403** `"La contrasena actual es incorrecta"` (también si la cuenta está inactiva: el mensaje no distingue); 422 texto
  `"La nueva contrasena debe ser distinta de la actual"` (solo si la actual es correcta); 422 lista por longitud (`current_password` vacía o > 128; `new_password` < 8 o > 128); 401; 5xx.
- **403 = contraseña actual incorrecta, no falta de permiso** (§3.4, §10): es la única excepción a la regla general del 403 (001 FR-017). Se muestra en el formulario y la sesión **no** se cierra.
- **El 422 de longitud incluye el valor enviado** (`input`, contraseña en claro) en `detail`: el panel **nunca** lo muestra, registra ni almacena (FR-025, DEP-4, PE-1).
- **Efecto en la sesión**: el token es un HMAC sin estado con `username` y `exp`; el servidor **no lo ata a la contraseña ni mantiene lista de revocación** y no existe endpoint de logout. Tras un cambio
  exitoso, el token actual y los de otras pestañas o dispositivos **siguen siendo válidos hasta `exp`** (verificado por lectura; PE-2). **Decisión Q-1 = B**: tras un cambio confirmado el panel hace un **cierre local** (limpia la sesión y los datos del administrador de la pestaña actual y lleva
  al login con "Cambiaste tu contraseña. Ingresá nuevamente"). Es solo local: **no revoca el token, no cierra otras pestañas ni dispositivos y no se presenta como revocación del servidor**.
- **Hash**: el servidor verifica y guarda hashes bcrypt (`bcrypt==4.2.0` fijado). El panel nunca calcula, recibe ni persiste hashes (001 FR-003; Constitution III).
- **Límite de bcrypt**: bcrypt considera solo los primeros **72 bytes** (UTF-8) de la contraseña, no 72 caracteres (observación de bcrypt para la versión fijada, **no verificada en ejecución**; PE-4). El panel no trunca ni transforma contraseñas.

### Diferencias detectadas

| Diferencia | Efecto |
|---|---|
| 001 no define la ruta de "Mi perfil" (el pedido la daba por prevista) | DEP-1: ruta `/perfil` confirmada; pendiente de aplicar en 001 |
| El perfil compartido de 001 no tiene operación de actualización ni el cliente soporta `PATCH` | DEP-2 y DEP-3 |
| 001 no tiene un cierre de sesión con aviso de cambio de contraseña | DEP-6 |
| `PATCH /me` no valida el formato de email, acepta `null` (borra) y `""` | **El panel es más estricto que el backend** (Q-2): exige email no vacío, con formato básico y recortado; **nunca** envía `null` ni `""`. Todo valor que el panel envía es aceptado por el contrato (el conjunto del panel está incluido en el del backend); el panel rechaza localmente cosas que la API aceptaría |
| La unicidad del email distingue mayúsculas y el panel **no** lo pasa a minúsculas | El servidor puede aceptar `A@x.com` y `a@x.com` como cuentas distintas; el panel no lo anticipa |
| Una cuenta puede tener hoy `email: null` o un email que no cumple el formato básico (la API no lo validó) | Se muestra tal cual; el formato se valida solo al guardar un valor nuevo |
| El 422 de longitud de contraseña devuelve `input` con la contraseña | FR-025; corrección de backend PE-1 (**bloquea producción**) |
| El token sigue válido tras cambiar la contraseña; sin revocación ni versión de credencial | Cierre local acordado (Q-1 = B); PE-2 |
| Un token de cuenta eliminada sigue pasando la autenticación; `GET /me` da 404 y `PATCH` da 400 | 001 FR-012 rechaza; PATCH 400 se informa como cuenta no editable |
| La cuenta inactiva aún puede editar su email y recibe 403 "contraseña incorrecta" al cambiar la contraseña | 001 FR-013 la cierra al consultar `/me`; el mensaje 403 no distingue (PE-3) |
| Contraseñas largas: bcrypt considera los primeros 72 bytes, no caracteres (no verificado en ejecución) | El panel no trunca ni agrega reglas; se verifica en bytes en la integración real y se registra en PE-4 |

## Clarifications

### Session 2026-10-14

- Q: ¿Cómo se trata un 403 de `PATCH /me/password`? → A: Como "contraseña actual incorrecta" en el campo correspondiente, sin cerrar sesión ni mostrar "falta de permiso" (contrato §3.4/§10; 001 FR-017).
- Q: ¿Se envía la confirmación de la nueva contraseña? → A: No; es solo del cliente (el contrato no la admite).
- Q: ¿Se informa éxito antes de la confirmación de la API? → A: No; solo tras un 200 con cuerpo válido. Una falla de red o 5xx deja el resultado como no confirmado y no se repite automáticamente.
- Q: ¿El panel reintenta automáticamente una modificación? → A: Nunca.
- Q: **Q-1** ¿Qué hace la sesión tras un cambio de contraseña confirmado? → A: **Opción B**: cierre local (limpia la sesión y los datos del administrador de la pestaña actual) y login con "Cambiaste tu contraseña. Ingresá nuevamente". No revoca el token ni cierra otras pestañas y no se presenta como revocación del servidor. Si la conexión falla y no se sabe si el cambio se aplicó, no hay éxito ni cierre ni repetición automática.
- Q: **Q-2** ¿Se puede quitar el email o guardar uno vacío? → A: No. Se recortan espacios al inicio y al final antes de validar y enviar; no se tocan los internos ni se pasa a minúsculas; se valida un formato básico sin restringir proveedores ni verificar por correo.
- Q: ¿Ruta de "Mi perfil"? → A: `/perfil`, alineada con la navegación de 001 (DP-1).
- Q: ¿Cuándo se consulta el perfil? → A: Al abrir la pantalla, con el tratamiento de sesión y errores de 001 (DP-2).
- Q: ¿Botón "Verificar"? → A: Aprobado solo para un resultado incierto de la modificación de email: reconsulta `/me`, no repite el `PATCH` ni sobrescribe silenciosamente el borrador (DP-3).
- Q: ¿Se verifica automáticamente la contraseña tras un resultado incierto? → A: No (ni enviando credenciales ni simulando otro cambio); se explica la situación y las opciones disponibles.
- Q: ¿Qué campos se muestran? → A: `username`, `email` y `rol` cuando estén disponibles; solo el email es editable; la contraseña va en un formulario separado; nunca hashes, tokens ni datos internos (DP-4).
- Q: ¿Advertencia al abandonar con un email sin guardar? → A: Fuera del alcance (A-3).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Consultar mi perfil (Priority: P1)

Un administrador abre "Mi perfil" y ve los datos de su cuenta, distinguiendo lo que puede cambiar de lo que no.

**Why this priority**: es la base de las otras dos operaciones y valida la ruta, la carga y los errores de sesión.

**Independent Test**: con API real o simulada, abrir la pantalla con perfil completo, con `email: null`, con errores de red/5xx/404/401 y con rol desconocido o cuenta inactiva.

**Acceptance Scenarios**:

1. **Perfil correcto** — **Given** una sesión `authenticated`, **When** abre "Mi perfil", **Then** ve indicador de carga y luego "Usuario" y "Rol" como datos de solo lectura y "Email" como campo editable, todos con etiqueta visible.
2. **Email ausente** — **Given** `email: null`, **When** se muestra, **Then** el campo aparece vacío con el texto "Sin email registrado", sin valor ficticio.
3. **Campos no editables** — **Given** el perfil cargado, **When** se lee o se recorre con teclado, **Then** usuario y rol no tienen control de edición y su condición de solo lectura se indica en texto (no solo por color).
4. **Datos pertinentes** — **Given** el perfil cargado, **When** se lee, **Then** solo se muestran usuario, email y rol: no `admin_id`, `created_by`, `created_at`, `is_active`, hashes, tokens ni otros datos internos.
5. **Fallo de red o 5xx** — **Given** que la consulta falla, **When** ocurre, **Then** se muestra un error con "Reintentar", sin formularios editables ni datos inventados, y la sesión sigue abierta.
6. **Reglas de 001** — **Given** 401, 404, rol desconocido o `is_active=false` en la consulta, **When** llega, **Then** se aplican 001 FR-016, FR-012, FR-011 y FR-013 (cierre de sesión con su mensaje), no un error de la pantalla.
7. **Sin datos de otra sesión** — **Given** un logout y otro login, **When** abre "Mi perfil", **Then** no ve ni conserva datos ni borradores de la sesión anterior.
8. **Acceso** — **Given** `Admin` o `SUPERADMIN`, **When** navega a "Mi perfil" (menú o URL directa), **Then** accede; sin sesión, 001 FR-021 lo lleva al login.

---

### User Story 2 - Modificar mi email (Priority: P1)

El administrador corrige su email y ve el resultado confirmado por la API.

**Why this priority**: es una de las dos operaciones pedidas y define el patrón de operaciones de escritura (estado, confirmación, resultado incierto).

**Independent Test**: editar y guardar con éxito, con duplicado, con valor demasiado largo, con red caída y con 5xx; repetir con doble envío.

**Acceptance Scenarios**:

1. **Valor inicial** — **Given** el perfil cargado, **When** se muestra el formulario, **Then** el campo trae el email guardado (vacío con "Sin email registrado" si el perfil no tiene) y "Guardar email" está deshabilitado porque no hay cambios.
2. **Cambios sin guardar** — **Given** que edita el campo, **When** el valor recortado difiere del guardado, **Then** se indica "Hay cambios sin guardar" y se habilita "Guardar email".
3. **Éxito** — **Given** un email válido, **When** guarda y la API responde 200 con el perfil, **Then** se muestra "Email actualizado", el perfil mostrado pasa al valor devuelto por la API y el perfil compartido de 001 se actualiza (DEP-2); el indicador de cambios desaparece.
4. **Sin éxito anticipado** — **Given** el envío en curso, **When** aún no hay respuesta, **Then** no se muestra éxito, el valor mostrado como "guardado" no cambia y el botón indica "Guardando…".
5. **Envío duplicado** — **Given** un envío en curso, **When** pulsa de nuevo o presiona Enter, **Then** no se emite una segunda solicitud.
6. **Email vacío** — **Given** un campo vacío o solo de espacios (con o sin email guardado), **When** intenta guardar, **Then** ve "Ingresá tu email" asociado al campo, no se consulta al servidor y **no se envía `null` ni `""`**: el email no se puede quitar.
7. **Recorte de espacios** — **Given** `"  Ana.Perez@Mail.com "`, **When** guarda, **Then** se valida y se envía `"Ana.Perez@Mail.com"`: se recortan solo los espacios del inicio y del final; no se tocan espacios internos ni se pasa a minúsculas.
8. **Formato básico** — **Given** valores como `ana`, `ana@`, `@mail.com`, `ana@mail`, `ana@@mail.com` o `a na@mail.com`, **When** intenta guardar, **Then** ve "Ingresá un email válido" asociado al campo y no se consulta al servidor; un dominio de cualquier proveedor o propio (por ejemplo, `ana@estudio.com.ar`) se acepta, sin verificación por correo.
9. **Demasiado largo** — **Given** un valor de más de 255 caracteres (tras el recorte), **When** intenta guardar, **Then** ve el error asociado al campo y no se consulta al servidor.
10. **Email duplicado** — **Given** que otra cuenta usa ese email (409), **When** guarda, **Then** ve "Ese email ya está en uso" asociado al campo, conserva lo escrito y el perfil mostrado no cambia.
11. **Rechazo del servidor (422/400)** — **Given** una respuesta 422 o 400 (cuenta de `.env`), **When** llega, **Then** ve un mensaje comprensible fijo del panel ("No se pudo guardar el email" o "Tu cuenta no se puede modificar desde el panel"), sin texto del servidor.
12. **Resultado incierto y "Verificar"** — **Given** una falla de red o 5xx al guardar, **When** ocurre, **Then** ve que **no se pudo confirmar** si el cambio se aplicó, con la acción "Verificar" y sin repetir el envío automáticamente. "Verificar" **solo reconsulta `GET /me`**: no repite el `PATCH` y **nunca sobrescribe el texto del borrador**. Si el perfil devuelto muestra el email escrito, se informa que figura aplicado; si no, el borrador se conserva intacto y el guardado sigue disponible como una operación nueva.
13. **No se tocan otros campos** — **Given** cualquier guardado, **When** se envía, **Then** el cuerpo contiene solo `email`.

---

### User Story 3 - Cambiar mi contraseña (Priority: P1)

El administrador cambia su contraseña indicando la actual, la nueva y su confirmación, sin exponerla.

**Why this priority**: es la operación más sensible: exige manejo seguro de secretos, errores diferenciados y la excepción del 403.

**Independent Test**: cambio exitoso, confirmación distinta, nueva demasiado corta o larga, igual a la actual, actual incorrecta, red caída, 5xx y 401, con doble envío.

**Acceptance Scenarios**:

1. **Campos y visibilidad** — **Given** el formulario, **When** se muestra, **Then** hay tres campos con etiqueta visible ("Contraseña actual", "Contraseña nueva", "Confirmar contraseña nueva"), ocultos por defecto y con un control accesible de mostrar/ocultar cada uno, con su estado anunciado.
2. **Confirmación distinta** — **Given** nueva y confirmación diferentes, **When** intenta enviar, **Then** ve "Las contraseñas nuevas no coinciden" asociado a la confirmación y no se consulta al servidor.
3. **Reglas de la nueva** — **Given** una nueva de menos de 8 o más de 128 caracteres, o igual a la actual, **When** intenta enviar, **Then** ve el error del campo y no se consulta al servidor. La actual solo se exige no vacía: no se le aplican reglas de creación y ninguna contraseña se recorta, trunca ni transforma.
4. **Éxito y cierre local** — **Given** datos válidos y un 200 con cuerpo válido, **When** responde, **Then** los tres campos se vacían y el panel hace un **cierre local**: limpia la sesión y los datos del administrador de la pestaña actual y lleva al login con "Cambiaste tu contraseña. Ingresá nuevamente". Ese cierre no revoca el token, no cierra otras pestañas ni dispositivos y no se presenta como revocación del servidor (el aviso no la menciona).
5. **Actual incorrecta (403)** — **Given** un 403 de este endpoint, **When** llega, **Then** ve "La contraseña actual es incorrecta" asociado a ese campo, la sesión **no** se cierra, no aparece "falta de permiso" y no se activa el manejo global de 403.
6. **Nueva rechazada** — **Given** un 422 (texto "distinta de la actual" o lista de longitud), **When** llega, **Then** ve el mensaje fijo del panel en el campo correspondiente, sin `msg` ni `input` del servidor.
7. **Envío duplicado** — **Given** un envío en curso, **When** vuelve a pulsar o presiona Enter, **Then** no se emite otra solicitud y se ve "Cambiando contraseña…".
8. **Conexión** — **Given** una falla de red, **When** ocurre, **Then** **no se muestra éxito, no se cierra la sesión y no se repite la solicitud**; ve que no se pudo confirmar el cambio (resultado incierto, FR-029) con la explicación y las opciones disponibles.
9. **Servidor** — **Given** un 5xx, **When** ocurre, **Then** ve un error del servidor distinto del de conexión, con el mismo criterio de resultado no confirmado, sin cierre de sesión y sin reintento automático.
10. **200 inválido** — **Given** un 200 cuyo cuerpo no es el esperado, **When** llega, **Then** se trata como resultado no confirmado (no hay éxito ni cierre de sesión).
11. **Sesión inválida** — **Given** un 401 vigente, **When** llega, **Then** 001 FR-016 cierra la sesión una sola vez y los campos se limpian.
12. **Cuenta de entorno** — **Given** un 400 (admin de `.env`, solo desarrollo/QA), **When** llega, **Then** ve "Tu cuenta no permite cambiar la contraseña desde el panel".
13. **Sin verificación automática** — **Given** un resultado incierto, **When** se muestra el mensaje, **Then** el panel no envía credenciales ni simula otro cambio para comprobarlo, y no ofrece "Verificar" para la contraseña.
14. **Sin secretos** — **Given** cualquier resultado, **When** se inspecciona el navegador, **Then** ninguna contraseña aparece en almacenamiento, URL, consola, logs ni mensajes.
15. **Limpieza al abandonar** — **Given** campos con contenido, **When** navega a otra pantalla, cierra sesión, vence la sesión o cambia de administrador, **Then** los campos se vacían y no se restauran al volver.

---

### User Story 4 - Operaciones independientes, sesión y respuestas tardías (Priority: P1)

Cada formulario falla y se recupera por separado, y nada de una sesión anterior contamina la actual.

**Why this priority**: protege la integridad de la cuenta (Constitution III) ante carreras y fallos parciales.

**Independent Test**: fallos cruzados entre formularios, logout/expiración/cambio de administrador con operaciones en vuelo y respuestas tardías.

**Acceptance Scenarios**:

1. **Formularios independientes** — **Given** un error en el email, **When** se ve el formulario de contraseña, **Then** sus campos, errores y estado no cambian, y viceversa.
2. **Operaciones simultáneas** — **Given** un cambio de email en curso, **When** intenta cambiar la contraseña, **Then** cada operación sigue su propio estado sin invalidar la otra ni compartir bloqueo de envío.
3. **Respuesta tardía de otra sesión** — **Given** un guardado en vuelo, **When** se cierra la sesión o inicia otra (otra generación o `adminId`), **Then** su respuesta se descarta: no actualiza el perfil mostrado ni el compartido ni muestra mensajes.
4. **Salir con una solicitud en vuelo** — **Given** un guardado en vuelo de la sesión vigente, **When** el usuario cambia de pantalla, **Then** el servidor puede haberlo procesado igualmente; su respuesta (misma generación) actualiza el perfil compartido, sin mensajes en una pantalla que ya no está.
5. **Expiración o logout** — **Given** vencimiento o "Cerrar sesión", **When** ocurren, **Then** se descartan borradores, contraseñas y resultados, y no queda nada del administrador anterior.
6. **Perfil cambiado por otro medio** — **Given** que otra cuenta (006) modificó el email de este administrador, **When** actualiza o reintenta la consulta, **Then** el perfil mostrado refleja el valor del servidor y un borrador sin guardar se conserva sin sobrescribirse.
7. **Fallo de consulta posterior** — **Given** una consulta de perfil que falla tras un guardado exitoso, **When** ocurre, **Then** no se reemplaza el perfil mostrado por un formulario vacío o incompleto.

---

### User Story 5 - Uso en celular y con teclado (Priority: P2)

La pantalla se lee y opera a 320, 768 y 1280 px y solo con teclado.

**Why this priority**: Constitution VII exige adaptabilidad y accesibilidad.

**Independent Test**: recorrer la pantalla a 320, 768 y 1280 px y solo con teclado, con y sin errores.

**Acceptance Scenarios**:

1. **Celular** — **Given** 320 px, **When** ve la pantalla, **Then** el contenido se apila sin desplazamiento horizontal de la página.
2. **Teclado** — **Given** navegación solo con teclado, **When** recorre y envía los formularios, **Then** los campos, controles de mostrar/ocultar y botones se alcanzan en orden lógico, con foco visible, y Enter envía una sola vez.
3. **Errores asociados** — **Given** un error de validación o del servidor, **When** aparece, **Then** se asocia al campo (anunciado a lector de pantalla), el foco va al primer campo con error y el mensaje no depende solo del color.
4. **Estados anunciados** — **Given** carga, envío, éxito o resultado incierto, **When** cambian, **Then** se anuncian sin mover el foco innecesariamente.

---

### Edge Cases

- **Email igual al guardado** (tras el recorte): no hay cambios; "Guardar email" permanece deshabilitado y no se emite solicitud.
- **Email con espacios en los extremos**: se recortan antes de validar y enviar; los internos no se tocan (y un espacio interno hace inválido el formato).
- **Campo vacío o solo espacios**: error "Ingresá tu email"; no se envía nada; el email no se puede quitar, aunque la API acepte `null`.
- **Email que otra cuenta tiene con otra capitalización**: la unicidad distingue mayúsculas, así que el servidor lo aceptaría; el panel no lo pasa a minúsculas ni lo anticipa.
- **Perfil con `email: null`**: se muestra "Sin email registrado"; el formulario empieza vacío, sin cambios y sin envío posible hasta ingresar un email válido.
- **Email guardado que no cumple el formato básico** (la API no lo validó): se muestra tal cual; el formato se valida solo para el valor nuevo que se guarda.
- **403 en `PATCH /me`** (no documentado): se trata como error genérico de permiso de 001 FR-017, sin cierre de sesión ni mensaje de contraseña.
- **Cuenta eliminada o inactiva durante la sesión**: la consulta de perfil la rechaza (001 FR-012, FR-013); un `PATCH` posterior de una cuenta eliminada responde 400 y se informa como cuenta no editable.
- **Otra pestaña con la misma cuenta o un dispositivo**: las sesiones son independientes (001 FR-019); el cierre local tras cambiar la contraseña afecta solo a la pestaña actual y las demás conservan su token válido hasta `exp` (PE-2).
- **Cambio de contraseña hecho por un SUPERADMIN (006) con esta sesión abierta**: la contraseña actual escrita puede no coincidir y el servidor responde 403; el token vigente sigue siendo válido.
- **Contraseñas con caracteres multibyte o muy largas**: el servidor mide 8..128 en caracteres; bcrypt considera solo los primeros 72 **bytes** (UTF-8). El panel no trunca ni transforma contraseñas y no agrega reglas a la actual que impidan verificar una credencial existente; el límite en bytes se verifica en la integración real (PE-4).
- **Doble clic o Enter repetido**: una sola solicitud por operación en curso.
- **Resultado incierto de la contraseña**: si el primer intento sí se aplicó, repetir con la contraseña anterior daría "actual incorrecta"; el mensaje de resultado incierto lo anticipa.
- **Éxito de contraseña con otra operación en vuelo**: el cierre local aborta la sesión; las respuestas posteriores de esa sesión se descartan.
- **Rol**: la pantalla es idéntica para `Admin` y `SUPERADMIN`.

## Requirements *(mandatory)*

### Functional Requirements

**Acceso y estructura**

- **FR-001**: La pantalla "Mi perfil" MUST estar disponible para `Admin` y `SUPERADMIN` autenticados, dentro del layout de 001, tanto desde el menú como por URL directa, y MUST NOT renderizar contenido ni consultar la API sin una sesión `authenticated` (001 FR-021, FR-022). La ruta se registra según DEP-1.
- **FR-002**: La feature MUST reutilizar de 001 la sesión, la generación, la cancelación, el cliente protegido, la protección de rutas, el layout, los tokens y el tratamiento de 401/403/red. MUST NOT crear otro login, otro almacenamiento de sesión ni otro cliente HTTP.
- **FR-003**: La pantalla MUST permitir únicamente consultar el perfil propio, modificar el email propio y cambiar la contraseña propia. MUST NOT ofrecer ninguna acción sobre otras cuentas, rol, `username`, estado de actividad ni eliminación.
- **FR-004**: Las operaciones MUST usar solo `GET /me`, `PATCH /me` y `PATCH /me/password`. MUST NOT enviar `username`, `admin_id` ni campos distintos de los declarados por cada cuerpo.

**Consulta del perfil**

- **FR-005**: Al abrir la pantalla el panel MUST consultar `GET /api/admin/admins/me` y mostrar carga, perfil disponible o error con "Reintentar", como estados distintos. No se muestran formularios editables sin un perfil válido cargado.
- **FR-006**: El perfil MUST mostrar únicamente `username`, `email` y `rol`, cuando estén disponibles, con etiquetas en español: "Usuario", "Email" y "Rol" (con el mismo rótulo que el layout de 001). MUST NOT mostrarse `admin_id`, `created_by`, `created_at`, `is_active`, hashes, tokens ni otros datos internos.
- **FR-007**: Los datos no editables (usuario y rol) MUST distinguirse en texto y presentación de los editables y MUST NOT tener control de edición; **solo el email es editable** y la contraseña se cambia en un formulario separado. Un dato ausente (`email: null`) MUST mostrarse como "Sin email registrado" y MUST NOT recibir un valor ficticio.
- **FR-008**: La respuesta MUST validarse (`unknown` → perfil): `rol` exactamente `SUPERADMIN` o `Admin`, `username` texto, `email` texto o `null`, `is_active` booleano y `admin_id` entero (para la identidad). Un incumplimiento es respuesta inválida: error de la pantalla, sin datos parciales.
- **FR-009**: 401, 404, rol desconocido y `is_active=false` en la consulta MUST tratarse como en 001 (FR-016, FR-012, FR-011, FR-013); red y 5xx MUST mostrar error con "Reintentar" sin cerrar la sesión (001 FR-018).
- **FR-010**: La consulta y la edición MUST ser operaciones distintas: un fallo de consulta MUST NOT reemplazar datos válidos ya mostrados por un formulario vacío o incompleto, y una consulta posterior MUST NOT sobrescribir un borrador sin guardar.

**Modificación del email**

- **FR-011**: El formulario de email MUST iniciar con el email del perfil (vacío si es `null`) y MUST distinguir "sin cambios" de "hay cambios sin guardar" (el valor recortado difiere del guardado); "Guardar email" solo está habilitado con cambios y sin una operación en curso.
- **FR-012**: Antes de enviar, el panel MUST **recortar los espacios del inicio y del final** (sin tocar los internos ni cambiar mayúsculas) y validar sobre el valor recortado, en este orden: (a) **no vacío** ("Ingresá tu email"); (b) **formato básico** ("Ingresá un email válido"): sin espacios ni caracteres de control, exactamente una `@`, parte local y dominio no vacíos y dominio con al menos un punto interior (sin punto al inicio, al final ni consecutivos); (c) **a lo sumo 255 caracteres** ("El email no puede superar los 255 caracteres"). MUST NOT restringir proveedores o dominios, exigir verificación por correo ni agregar otra regla. El email **no se puede quitar ni dejar vacío**.
- **FR-013**: El envío MUST emitir `PATCH /me` con un cuerpo que contenga solo `email`, con el valor recortado y validado. MUST NOT enviar `null` ni `""`.
- **FR-014**: El panel MUST NOT informar éxito hasta recibir un 200 con un `AdminResponse` válido para la misma cuenta. Con éxito MUST mostrar "Email actualizado", reemplazar el perfil mostrado por el devuelto y actualizar el perfil compartido de 001 (DEP-2). No se requiere nueva consulta; si el 200 llega con cuerpo inválido, el resultado se trata como no confirmado (FR-029).
- **FR-015**: Los errores del email MUST mostrarse asociados al campo: vacío → "Ingresá tu email"; formato → "Ingresá un email válido"; 409 → "Ese email ya está en uso"; longitud (cliente o 422 de lista) → "El email no puede superar los 255 caracteres"; 400 → "Tu cuenta no se puede modificar desde el panel"; otros 4xx → "No se pudo guardar el email". El borrador MUST conservarse.

**Cambio de contraseña**

- **FR-016**: El formulario MUST pedir contraseña actual, contraseña nueva y confirmación, todas ocultas por defecto, con un control accesible de mostrar/ocultar por campo y estado anunciado (001 FR-002).
- **FR-017**: Antes de enviar MUST verificar: confirmación igual a la nueva; nueva de **8 a 128 caracteres** (contrato §3.4); nueva distinta de la actual; actual no vacía. MUST NOT aplicar reglas de creación a la actual (ni límites que impidan verificar una credencial existente), agregar reglas de composición que el contrato no declare, ni **recortar, truncar o transformar** ninguna contraseña.
- **FR-018**: El envío MUST emitir `PATCH /me/password` con `current_password` y `new_password` únicamente. La confirmación MUST NOT enviarse.
- **FR-019**: Un 403 de este endpoint MUST mostrarse como "La contraseña actual es incorrecta" asociado al campo de contraseña actual, MUST NOT cerrar la sesión, MUST NOT mostrarse como falta de permiso y MUST NOT activar el manejo global de 403. Esta excepción MUST implementarse sin alterar la regla general de 001 FR-017 (DEP-3).
- **FR-020**: Los errores MUST diferenciarse con textos propios del panel: actual incorrecta (403); nueva inválida o igual a la actual (422); conexión; error del servidor (5xx); sesión inválida (401, 001 FR-016); cuenta no editable (400). Los mensajes MUST NOT incluir texto, `msg`, `input` ni códigos del servidor.
- **FR-021**: Mientras el cambio está en curso, el panel MUST mostrar "Cambiando contraseña…" e impedir envíos duplicados (clic o Enter). MUST NOT reintentar automáticamente.
- **FR-022**: Con éxito (200 con cuerpo válido) el panel MUST hacer un **cierre local**: vaciar los tres campos, limpiar la sesión y los datos del administrador de la pestaña actual (001 FR-024) y llevar al login con el aviso **"Cambiaste tu contraseña. Ingresá nuevamente"** (DEP-6). El cierre MUST NOT presentarse como revocación del servidor, MUST NOT asumir revocación ni renovación de token ni cierre de otras pestañas o dispositivos, y el aviso MUST NOT prometerlo. Sin un 200 válido (red, 5xx, cuerpo inválido) MUST NOT haber éxito ni cierre ni repetición automática.

**Secretos**

- **FR-023**: Las contraseñas MUST permanecer solo en el estado en memoria del formulario. MUST NOT guardarse en `localStorage`, `sessionStorage`, IndexedDB, cookies, URL ni en el estado compartido de sesión de 001 (Constitution III).
- **FR-024**: Las contraseñas MUST NOT registrarse en consola, logs, mensajes de error ni herramientas de seguimiento del cliente.
- **FR-025**: El panel MUST descartar siempre el campo `input` (y el `msg` crudo) de los `detail` 422 de estas operaciones: la API puede devolver allí la contraseña enviada. La normalización de errores MUST traducir por campo (`loc`) y tipo a mensajes fijos del panel (DEP-4).
- **FR-026**: Los campos de contraseña MUST vaciarse y volver a ocultarse al completar el cambio, al abandonar la pantalla, al cerrar sesión, al vencer la sesión y al cambiar de administrador. No se restauran al volver.

**Operaciones, sesión y resultado incierto**

- **FR-027**: Cada formulario MUST mantener su propio estado (inactivo, enviando, éxito, error, resultado incierto). Un error o una operación en curso de uno MUST NOT invalidar, bloquear ni limpiar el otro.
- **FR-028**: Toda solicitud MUST llevar la generación de sesión y el `adminId` vigentes al iniciarse. Una respuesta (éxito o error) de otra generación o de otro `adminId` MUST descartarse sin actualizar el perfil mostrado, el compartido ni los mensajes (001 FR-019c). Un 401 de una generación anterior MUST NOT cerrar la sesión vigente.
- **FR-029**: Si una modificación falla por red, por 5xx o con un 200 de cuerpo inválido, el panel MUST declarar que **no pudo confirmar** si el cambio se aplicó, MUST NOT mostrar éxito, MUST NOT afirmar que no ocurrió, MUST NOT repetirla automáticamente y MUST explicar la situación y las opciones disponibles. Email: "Verificar" reconsulta `GET /me` (no repite el `PATCH` ni sobrescribe el texto del borrador). Contraseña: el panel MUST NOT verificar automáticamente (ni enviando credenciales ni simulando otro cambio) ni ofrecer "Verificar"; el texto explica que el cambio pudo haberse aplicado y que el usuario puede (a) volver a intentarlo manualmente (si la contraseña actual figura como incorrecta, pudo haberse aplicado y debe probar con la nueva) o (b) cerrar sesión e ingresar él mismo con la contraseña nueva, y con la anterior si esa no funciona. Un reintento manual del usuario es una operación nueva.
- **FR-030**: Si el usuario abandona la pantalla con una modificación en vuelo, la solicitud MUST seguir su curso; su respuesta de la sesión vigente MUST actualizar el perfil compartido (FR-014) sin mostrar mensajes, y un 200 válido del cambio de contraseña MUST aplicar igualmente el cierre local de FR-022 (el cambio ya ocurrió en el servidor). Logout, expiración y cambio de administrador MUST abortar las solicitudes (`sessionAbortSignal`) y limpiar borradores, contraseñas y resultados.
- **FR-031**: El perfil mostrado MUST vivir solo en memoria y asociarse a la sesión. MUST NOT persistirse el email ni el perfil completo en almacenamiento del navegador (001 FR-019).

**Presentación y accesibilidad**

- **FR-032**: El diseño MUST usar los tokens de 001 (crema, azul oscuro, celeste), apilarse sin desplazamiento horizontal desde 320 px y ser operable por teclado con foco visible y orden lógico (001 FR-030, FR-031).
- **FR-033**: Cada campo MUST tener etiqueta visible; cada error MUST asociarse al campo y anunciarse, con el foco en el primer campo con error tras un envío rechazado por el cliente; los estados (carga, envío, éxito, error, incierto) MUST NOT depender solo del color.
- **FR-034**: Todos los textos MUST estar en español y ser comprensibles para una persona no técnica; MUST NOT nombrar módulos o sistemas internos (APIAdmin, bcrypt, token, endpoint, Postgres) ni reproducir mensajes del servidor.

### Key Entities

- **Perfil del administrador**: datos visibles de la cuenta propia (usuario, email o ausencia, rol) validados desde `AdminResponse`; vive en memoria y se comparte con 001.
- **Borrador de email**: texto en edición; se compara con el email guardado para indicar cambios sin guardar.
- **Borrador de contraseña**: tres valores efímeros en memoria (actual, nueva, confirmación) con su visibilidad; nunca persistidos.
- **Estado de operación**: inactivo, enviando, éxito, error de campo, error general o resultado no confirmado; uno por formulario.
- **Identidad de solicitud**: generación de sesión y `adminId` vigentes al iniciar una operación; deciden si una respuesta se acepta o se descarta.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: Con el perfil completo, con `email: null` y con los errores de consulta, la pantalla muestra en el 100 % de las pruebas el estado correcto (carga, perfil, error con reintento) y nunca un valor ficticio ni datos distintos de usuario, email y rol (ni `admin_id`, `created_by`, `created_at`, `is_active`, hashes o tokens).
- **SC-002**: En el 100 % de las pruebas los datos no editables carecen de control de edición y se distinguen de los editables sin depender solo del color.
- **SC-003**: Ninguna solicitud de modificación contiene campos distintos de `email` (email) o `current_password` y `new_password` (contraseña); nunca se envía la confirmación, `null` ni `""`; el email enviado está recortado, no vacío y con formato básico válido, sin cambiar mayúsculas ni espacios internos.
- **SC-004**: El éxito de una modificación solo se muestra tras un 200 válido en el 100 % de las pruebas, y tras él el perfil mostrado y el compartido coinciden con la respuesta (email) o se hace el cierre local con el aviso acordado (contraseña).
- **SC-005**: Con envío doble (clic o Enter) se emite exactamente una solicitud por operación en el 100 % de las pruebas, y ninguna modificación se repite automáticamente.
- **SC-006**: Un 403 en el cambio de contraseña se muestra como error del campo "contraseña actual" y deja la sesión abierta en el 100 % de las pruebas; ningún otro 403 de estas operaciones muestra ese mensaje.
- **SC-007**: Con red caída, 5xx o 200 inválido en una modificación, el panel declara resultado no confirmado, no muestra éxito, no cierra la sesión, no repite y explica las opciones disponibles en el 100 % de las pruebas; en el email ofrece "Verificar", que reconsulta `/me` sin repetir el `PATCH` ni sobrescribir el borrador.
- **SC-013**: Tras un cambio de contraseña confirmado, la pestaña actual queda sin sesión ni datos del administrador y el login muestra "Cambiaste tu contraseña. Ingresá nuevamente" en el 100 % de las pruebas; en ningún texto ni prueba el cierre se presenta como revocación del servidor y otras sesiones no se ven afectadas por el panel.
- **SC-008**: Una respuesta tardía de otra sesión o de otro administrador no modifica el perfil mostrado, el compartido ni los mensajes en el 100 % de las pruebas, incluidas 20 operaciones intercaladas con logout/login.
- **SC-009**: Tras completar, abandonar, cerrar sesión, vencer o cambiar de administrador, ningún campo de contraseña conserva su valor, y en ningún momento aparece una contraseña en almacenamiento del navegador, URL, consola, logs ni mensajes; el `input` de un 422 nunca se muestra ni se registra.
- **SC-010**: Un error en un formulario no cambia el estado, los campos ni los errores del otro en el 100 % de las pruebas.
- **SC-011**: La pantalla se usa sin desplazamiento horizontal de la página a 320, 768 y 1280 px, todas sus acciones se completan solo con teclado y cada error se asocia a su campo.
- **SC-012**: Ningún mensaje de la pantalla nombra sistemas internos ni reproduce textos del servidor, y la pantalla no ofrece acciones sobre otras cuentas, rol, usuario ni eliminación.

## Assumptions

- 001 se implementa antes o junto con esta feature; sin su sesión, layout y cliente no puede probarse. Los cambios DEP-1 a DEP-6 son cambios mínimos de diseño en 001, aún no aplicados en sus documentos.
- Las pruebas de integración se hacen contra `APIAdmin/FastApi` real con CORS habilitado (P1, hoy sin verificar, incluido `PATCH`), con habilitación explícita y cuentas descartables identificadas por corrida (el admin de `.env` no sirve para entrar al panel, 001). Las pruebas con API simulada no las sustituyen.
- La verificación del contrato se hizo leyendo el código; la ejecución real es evidencia pendiente.
- Los textos de mensajes y etiquetas son propuestas de redacción, salvo los heredados de 001 y del contrato.
- Se mantienen tokens, accesibilidad y herramientas de 001/002; esta spec no agrega bibliotecas ni elige tecnología.
- El servidor identifica a la cuenta por el `username` del token; el panel no puede apuntar estas operaciones a otra cuenta.

## Requisitos pospuestos (fuera de v1)

No se simulan en el frontend. Cada uno conserva su origen.

| Id | Requisito pospuesto | Origen | Qué se necesita para retomarlo |
|---|---|---|---|
| **RP-01** | Cerrar o invalidar otras sesiones (o revocar el token) tras cambiar la contraseña | El cierre acordado es solo local (Q-1 = B); el token no tiene revocación (PE-2) | Mecanismo de revocación o versión de credencial en APIAdmin |
| **RP-02** | Validación completa de email (RFC), lista de dominios permitidos o verificación por correo | Q-2: solo formato básico; la API no ofrece más | Regla acordada y soporte en la API |
| **RP-03** | Recuperación de contraseña, cambio de `username` o rol, y quitar el email | Exclusiones del pedido y Q-2 | Endpoints y decisión de producto |
| **RP-04** | Advertencia al abandonar la pantalla con un email sin guardar | A-3: fuera del alcance | Decisión de producto |
| **RP-05** | Mostrar la fecha de creación de la cuenta u otros datos del perfil | DP-4: solo usuario, email y rol | Decisión de producto |

## Pendientes externos

Ninguno se implementa ni se declara resuelto en esta tarea; ninguno bloquea especificar el frontend.

| Id | Pendiente | Responsable | Condición de cierre | Condiciona |
|---|---|---|---|---|
| **PE-1** | El 422 de `PATCH /me/password` (y de otros cuerpos con secretos) incluye `input` con la contraseña enviada (documentado en el contrato §10 con un ejemplo real). **Ocultarlo en la interfaz no corrige la exposición del backend** | APIAdmin | Respuestas de validación sin el valor de campos secretos, verificadas contra la API real | **Bloquea producción**; el panel ya lo descarta y no lo registra (FR-025) |
| **PE-2** | El token no se revoca ni se ata a la contraseña tras un cambio; no hay logout remoto. El cierre local acordado (Q-1 = B) **no** lo corrige | APIAdmin | Decisión y mecanismo de revocación | RP-01; limitación documentada |
| **PE-3** | La cuenta inactiva puede editar su email y recibe el mismo 403 "contraseña incorrecta" | APIAdmin | Verificar `is_active` en las operaciones propias y diferenciar el mensaje | Claridad de errores; 001 la rechaza al consultar `/me`. Se conservan las condiciones de producción ya acordadas |
| **PE-4** | Contraseñas > 72 **bytes** (UTF-8): bcrypt solo considera los primeros 72 bytes (`bcrypt==4.2.0`) y no se informa al usuario | APIAdmin | Verificar el comportamiento real en bytes (72, 73 y 128 bytes; ASCII y multibyte) y documentarlo; el panel no trunca ni agrega reglas a la contraseña actual | Informativo; si se confirma un truncamiento silencioso, si el panel debe avisar o limitar la nueva contraseña en bytes se lleva a clarify |
| **P1** | CORS de `APIAdmin/FastApi` sin verificar | APIAdmin | Preflight real **también para `PATCH`** desde el origen del panel, contra la instancia real | Integración desde el navegador |
| **P6/D5** | El admin de `.env` no debe existir en producción | APIAdmin | Aplicado (contrato §13); condición de producción de 001 conservada | Los 400 de estas operaciones solo ocurren en desarrollo/QA |

## Decisiones

### Confirmadas

Sin aprobación del equipo completo.

- **Instrucción original (2026-10-14)**: alcance (consultar perfil, modificar email, cambiar contraseña), exclusiones, pantalla "Mi perfil", reutilización de 001, hashes solo en backend, la confirmación no se envía, 403 de contraseña como
  error de campo, sin reintentos automáticos de modificaciones, tratamiento de resultado incierto, limpieza de contraseñas y diferenciación de errores.
- **Clarify (2026-10-14)**:
  - **Q-1 = B**: tras un cambio de contraseña confirmado, cierre local (limpia la sesión y los datos del administrador de la pestaña actual) y login con "Cambiaste tu contraseña. Ingresá nuevamente". No revoca el token ni cierra otras pestañas y no se presenta como revocación del servidor. Sin confirmación (red/5xx/cuerpo inválido): sin éxito, sin cierre y sin repetición automática.
  - **Q-2**: el email no se puede quitar ni guardar vacío; se recortan espacios al inicio y al final antes de validar y enviar (sin tocar los internos ni pasar a minúsculas); formato básico sin restringir proveedores ni verificar por correo; compatibilidad con el contrato verificada y diferencias documentadas ("Diferencias detectadas").
  - **DP-1** ruta `/perfil`, alineada con la navegación de 001; **DP-2** consulta del perfil al abrir, con el tratamiento de sesión y errores de 001; **DP-3** "Verificar" solo para el resultado incierto del email; **DP-4** campos visibles `username`, `email` y `rol`.
  - **A-3**: la advertencia al abandonar con un email sin guardar queda fuera del alcance.
  - **Dependencias externas**: P1 pendiente hasta verificar también `PATCH` en la instancia real; PE-1 bloquea producción; token sin revocación documentado con el cierre local; cuenta inactiva y admin de `.env` con las condiciones de producción ya acordadas; límite de bcrypt en bytes por verificar, sin truncar ni agregar reglas a la contraseña actual.
  - **Pruebas reales**: habilitación explícita y cuentas descartables identificadas por corrida; la limpieza elimina solo las cuentas creadas por esa corrida, nunca preexistentes ni el SUPERADMIN; sin credenciales en documentos, logs ni resultados.
- **Heredadas de 001**: 401 y vencimiento → login (FR-016); 403 sin cierre de sesión (FR-017); 404, rol desconocido e inactiva → rechazo (FR-011 a FR-013, Q2, Q3); sesión en `sessionStorage` sin contraseña ni email (FR-019); descarte de respuestas tardías (FR-019c); cierre local sin revocación (FR-024, FR-026).
- **Heredadas del contrato**: §3.1, §3.3, §3.4 (excepción del 403), §10 (`detail` string o lista), D5.

### Diferencias con las propuestas originales

- **DP-1, DP-2**: sin cambio de comportamiento (confirmadas).
- **DP-3**: la propuesta decía que, si la verificación mostraba el email escrito, se informaba que figuraba aplicado, y si no, el borrador se conservaba; ahora se **explicita** que "Verificar" solo reconsulta `/me`, no repite el `PATCH` y nunca sobrescribe el texto del borrador. No se aprueba "Verificar" para la contraseña.
- **DP-4**: la propuesta mostraba también "Cuenta creada"; la decisión confirmada incluye solo `username`, `email` y `rol`, así que **se retiró "Cuenta creada"** (RP-05) y ya no se exige `created_at` en la validación del perfil.
- **Q-1** y **Q-2**: reemplazan los valores por defecto provisionales (sesión abierta; vaciado a `null` y sin formato) por B y por email obligatorio con formato básico.

### Decisiones abiertas

Ninguna del producto. Condicional: si la verificación en bytes de PE-4 confirma un truncamiento silencioso, si el panel debe avisar o limitar la contraseña nueva en bytes se lleva a clarify (no se asume).
