# Research: 006-gestion-admins

**Fecha**: 2026-10-14. Decisiones técnicas del plan; el comportamiento de producto está en `spec.md` y no se reabre. Evidencia: **lectura de código** (no se ejecutó nada); donde se infiere el comportamiento de FastAPI se indica.

## R0. Estado real verificado antes de planificar

| Elemento | Hallazgo (2026-10-14) |
|---|---|
| `FrontAdmin/` | Sin `package.json` ni `src/`. Contiene `specs/`, `docs/`, `.specify/`, `prototypes/legacy/`. 001 a 005 son **solo diseño**; ninguna capacidad compartida existe en código |
| `prototypes/legacy/` | Prototipo HTML/JS contra `APIAdmin/Api` (otro servicio, roles distintos, rol editable, `confirm()` nativo). **No es reutilizable** ni referencia de contrato (su README lo declara) |
| Cliente protegido (001) | `requestProtected` solo `GET` (001 data-model §6). 005 lo amplía en **diseño** con `requestProtectedMutation` para `PATCH` y `forbidden: "caller" \| "global"` (005 `tasks.md` T009) |
| Normalización de errores | 005 SP-4/T007 la rediseña (sin `input`/`msg`/cuerpo; suma `conflict` y `badRequest`) |
| Módulos de 005 (diseño) | `src/profile/{operation,email-policy,password-rules,error-messages,copy}.ts` (T013, T030, T038, T016) |
| `ui-routes.md` de 001 | `/administradores` con `RequireSession` + `RequireRole([SUPERADMIN])`, hoy "Próximamente"; el texto dice "reservada para 004 (antes 006)": **desactualizado**, debe leerse 006 |
| CORS (P1) | `main.py` registra `CORSMiddleware` solo si `CORS_ALLOW_ORIGINS` no está vacío (`config.py`: default `""`); ningún archivo de entorno (`.env`, `.env.example`) define esa variable. Métodos `GET, POST, PATCH, DELETE, OPTIONS`; headers `Authorization, Content-Type, X-Client-Timezone`. **Middleware presente; origen sin configurar; preflight sin verificar** |
| Admin de `.env` (P6/D5) | `auth_service._credenciales_validas` cae al admin de `.env` en cualquier entorno (sin consultar `environment`) y también si la base falla |
| Autorización de gestión | `_require_superadmin` consulta la base por solicitud (rol `SUPERADMIN` + `is_active`); `require_admin_session` no consulta la base |
| 422 con contraseña (PE-1) | `CreateAdminRequest`/`UpdateAdminRequest` son modelos Pydantic estándar: el `detail` de 422 incluye `input` (contrato §10) |
| bcrypt (PE-4) | `bcrypt==4.2.0`; límite de 72 bytes; comportamiento ante más de 72 bytes **no verificado en ejecución** |

Consecuencia: el plan **no da por implementada** ninguna dependencia; cada una se audita primero (tarea de auditoría de 006, igual que 005 T001).

## R1. Estructura de pantallas y rutas

**Decisión**: una única ruta, `/administradores` (la de 001). Lista, detalle, creación, edición, restablecimiento y eliminación se resuelven **dentro de la página** con estado en memoria (cuenta seleccionada y panel activo); no hay subrutas ni `username` en la URL.
**Motivo**: (a) 001 solo reserva esa ruta y no define subrutas; (b) un `username` no debe viajar en la URL del navegador (historial, registros del servidor de archivos estáticos, referers) ni colisionar con segmentos fijos (`nueva`, `me`) ni con caracteres especiales (PG-1); (c) menos superficie de guard.
**Costo aceptado**: sin enlace directo a una cuenta ni botón "atrás" por cuenta. El foco y el teclado cubren la navegación interna (R14).
**Alternativas**: subrutas `/administradores/:username` (descartada por (b)); `?cuenta=` (descartada por (b)).

## R2. Cliente HTTP: DG-1

**Decisión**: **ampliar el cliente único** de 001 con la operación de escritura que 005 ya diseñó (`requestProtectedMutation`, T009) en lugar de crear otra:

```ts
requestProtectedMutation(path, {
  method: "POST" | "PATCH" | "DELETE",   // 005 diseña solo "PATCH"
  body?: unknown,                          // JSON; ausente en DELETE
  expectedGeneration: number,
  signal?: AbortSignal,
  forbidden: "caller" | "global",
}): Promise<unknown>
```

- Conserva Bearer, `X-Client-Timezone`, composición de señales, comparación de generación antes y después, 401 único de la generación vigente y normalización sin cuerpo.
- `Content-Type: application/json` solo si hay `body`. Permitido por CORS (`Content-Type`, `Authorization`, `X-Client-Timezone`) y métodos `POST`/`DELETE`/`PATCH` (verificado en código; el preflight real es P1).
- **Sin reintentos** en ningún método: el cliente no reintenta nunca (ni `GET`); cualquier repetición es una acción manual nueva.
- El `path` se arma con `encodeURIComponent(username)` en un único helper (`accountPath`, R6); el cliente no concatena otra cosa.
- **Audit-first**: si al implementar existe otra forma de la escritura, se extiende esa; no se agrega una segunda.

**Diferencia con la spec (DG-1 decía `forbidden: "global"`)**: 006 usa **`"caller"`** en todas sus llamadas. Razón: FR-019, FR-022 y FR-040 exigen distinguir el 403 "cuenta protegida" del 403 "sin permiso", y `"global"` no devuelve el control al llamador. FR-017 de 001 (informar falta de permiso **sin cerrar la sesión**) se cumple igual con un aviso en línea (R3). No cambia ningún comportamiento acordado.

## R3. Errores: DG-2 y tratamiento del 403

**Decisión**: sin cambios adicionales a 005 SP-4: `NormalizedApiError { kind, fieldErrors[{field, code}] | null, textDetail }`, sin `input`/`msg`/`ctx`/cuerpo. `field` = último elemento de `loc` (`username`, `email`, `password`, `is_active`). 006 solo **verifica en la auditoría** que `field` es el último elemento de `loc` y que 409/404/403 llegan como `conflict`/`notFound`/`forbidden`.
Mapeo por operación: ver `contracts/admins-api.md` §Errores. Resumen del 403 (`forbidden: "caller"`):

| Operación | 403 con objetivo `rol = SUPERADMIN` en pantalla | 403 con objetivo `Admin` |
|---|---|---|
| lista / detalle | — | "No tenés permiso para ver esta sección" (estado de la pantalla, sin datos; sesión intacta) |
| crear | — | "No tenés permiso para crear cuentas" |
| editar / restablecer / eliminar | "Esta cuenta está protegida y no se puede modificar/eliminar" | "No tenés permiso para realizar esta acción" |

Un 403 con objetivo `Admin` significa que el backend ya no considera SUPERADMIN activo al operador (rol o estado cambiaron): se informa y la sesión **no** se cierra (001 FR-017); la próxima consulta de 001 (`/me`) corrige el perfil si corresponde.
**422 de `POST`/`PATCH`**: la traducción usa `field` + `code` (p. ej. `string_too_short`, `string_too_long`, `value_error`); `value_error` en `username` equivale al reservado "me". Textos fijos propios (`copy.ts` de `src/admins/`); ni `msg` ni `input` llegan a la UI (FR-025). **Esto no corrige PE-1.**

## R4. Estado, orden de respuestas y operaciones simultáneas

**Decisión**: el estado de la pantalla es un reducer en memoria dentro de `AdminsPage`, montado con `key = ${generation}:${adminId}` (como 005): un cambio de identidad desmonta todo (listas, borradores, contraseñas, resultados). Sin caché de consultas, sin almacenamiento del navegador (FR-031), sin biblioteca nueva.

- **Lista**: `ListLoad` con `requestId` (una consulta vigente; una nueva aborta la anterior) y `epoch`. Cada mutación confirmada: (1) aplica localmente la respuesta confirmada (`upsert` o `remove` por `username`), (2) incrementa `epoch`, (3) lanza una reconsulta. Una respuesta de lista se aplica solo si `requestId` es el último y `epoch` no cambió desde que se inició: **una lista anterior nunca pisa el resultado de una mutación confirmada posterior** (FR-028).
- **Reconsulta fallida tras una mutación confirmada**: aviso no bloqueante "No se pudo actualizar la lista" con "Reintentar"; **no** cambia el resultado de la mutación (igual que 005).
- **Operaciones**: un `OperationState` **por operación y por cuenta**: `create` (uno), y por `username` `{ edit, reset, delete }`; la consulta de detalle y la de lista tienen su carga. Un error o una operación en curso no bloquea a las demás (FR-027). **Único bloqueo**: una segunda mutación (edit/reset/delete) sobre la **misma cuenta** mientras otra está `submitting` (botones deshabilitados con motivo visible).
- **Identidad**: `OpIdentity { generation, adminId, opId }` de 005 (`operation.ts`) leída de una **referencia** al snapshot vigente, no del cierre. Respuesta de otra identidad → `discardedStale`: no actualiza nada.
- **Sin concurrencia en el servidor**: la API no tiene `ETag`, versión ni `If-Match`; dos operadores o dos pestañas aplican **última escritura gana** (solo `email` e `is_active`). Se documenta; no se inventa control (ver "Cambios concurrentes" en R10).

## R5. Modelo de cuenta, validación de respuestas y gestionabilidad

**Decisión**: `adapters.ts` convierte `unknown` en `AdminAccount` (FR-008): `admin_id` entero, `username` texto, `email` texto o `null`, `rol` exactamente `"SUPERADMIN" | "Admin"`, `is_active` booleano. **Reutiliza el adaptador de `AdminResponse` de 001/005** (`src/api/adapters/admins.ts`, 001 T012) y lo extiende **solo** con `is_active`/`admin_id` si no los expone (auditoría). No se mapean `created_by`, `created_at` ni nada interno al modelo de vista (FR-006): se descartan en el adaptador. `password_hash` no existe en `AdminResponse` y si llegara se ignora.
Una lista es válida solo si todos sus elementos lo son; si no, `invalidResponse` (sin datos parciales). Un elemento duplicado de `username` se trata como respuesta inválida.

**`rowKind`** (función pura `accountAccess(account)`):

| Resultado | Condición | Acciones |
|---|---|---|
| `protected` | `rol === "SUPERADMIN"` | solo lectura; sin editar, restablecer ni eliminar (FR-009) |
| `unmanageable` | `username` contiene `/`, `?`, `#` o `%` (FR-041), **o** es exactamente `me` (R6) | solo texto + "Esta cuenta no se puede gestionar desde el panel" |
| `manageable` | resto, con `rol = "Admin"` | detalle, editar, restablecer, eliminar |

El SUPERADMIN es la única cuenta que puede ser la del operador, así que "cuenta propia" queda cubierta por `protected`; no se agrega comparación por `adminId`.
**Adición técnica no cubierta literalmente por FR-041 (marcada como PT-1)**: un `username` exactamente `me` también es `unmanageable`, porque `/api/admin/admins/me` es la ruta del **perfil propio** (`GET`/`PATCH /me`): operar con ese segmento afectaría la cuenta del operador, no la de la lista. No se puede crear por la API (longitud mínima 3), solo por inserción directa; el caso es prácticamente teórico y la regla es defensiva. Se confirma en la revisión de tareas; no bloquea.

## R6. Reglas de `username` y codificación de la ruta

**Decisión (DP-3 aprobada, acotada)**: `account-rules.ts` → `validateUsername(raw)`; **no transforma** el valor ni cambia mayúsculas; no recorta:

1. longitud 3 a 100 **por puntos de código** (como cuentan los caracteres Pydantic) → "El usuario debe tener entre 3 y 100 caracteres";
2. contiene `/`, `?`, `#` o `%` → "El usuario no puede contener / ? # ni %";
3. `raw.trim().toLowerCase() === "me"` → "Ese nombre de usuario está reservado" (comparación solo para validar; el valor enviado es el original; solo observable con espacios, p. ej. `" me "`).

No aprobado (**DP-3b**): rechazar espacios, caracteres de control y `\`. **Por defecto no se rechazan**: se envían tal cual y, en la ruta, codificados con `encodeURIComponent` (que codifica `\` y espacios, evitando que el navegador normalice `\` como `/`).
`accountPath(username)` = `/api/admin/admins/${encodeURIComponent(username)}` y es el **único** lugar que arma esa ruta; se invoca solo con `manageable`. Los nombres `.` y `..` (que algunos clientes normalizan fuera de la ruta) no pueden existir por la longitud mínima de 3; el caso de `%2e%2e` queda cubierto por rechazar `%`.
**PG-1 sigue abierto**: validar en el panel no impide que otros clientes creen valores incompatibles; que `? # %` o espacios funcionen con la codificación correcta se verifica en la integración real (cuenta descartable con espacio y con tilde; los rechazados no se pueden crear desde el panel, así que se prueba el caso de cuentas preexistentes creadas por el arnés directamente).

## R7. Email y cuerpo de `PATCH`: DG-5

**Decisión**: se **reutiliza** la política de 005 (`normalize`, `validate`, `toRequestValue` en `src/profile/email-policy.ts`, 005 T030) importándola; **no se copia**. Es una función pura sin acoplamiento al perfil; su ubicación se deja donde 005 la crea y, si el equipo prefiere moverla a un módulo común, el cambio es solo de ruta de importación (la tarea de auditoría de 006 lo registra). Si 006 se implementa antes que 005, esas tareas de 005 (T013, T030, T038) son **prerrequisito** y se construyen primero; no se reimplementan en `src/admins/`.
- Creación: email opcional (DP-4b, valor por defecto de la spec): vacío tras recorte → **no se envía**; completado → política de 005.
- Edición: `buildPatch(account, draft)` devuelve **solo campos modificados**:
  - `email`: se envía si `trim(draft.email) !== (account.email ?? "")` **y** pasa la política; si la cuenta tiene email y el borrador queda vacío → error "El email no puede quedar vacío" (no se puede quitar); si la cuenta no tiene email y el borrador queda vacío → sin cambio (no se envía).
  - `is_active`: se envía si el booleano del borrador difiere del de la cuenta, **incluido `false`** (la comparación es `!==` sobre booleanos, nunca "truthiness").
  - Nunca `password`, rol, `username`, `null` ni `""`. Si el objeto resultante está vacío → "Guardar cambios" deshabilitado ("Sin cambios").
  - Test de propiedad: para toda combinación de borradores, `JSON.stringify(body)` no contiene `null` ni `""` y contiene `is_active:false` cuando corresponde.
- Diferencias de validación con el backend: el backend solo limita a ≤ 255 caracteres, sin recorte, sin formato y con `UNIQUE` sensible a mayúsculas; la política del panel es **más estricta** (formato básico, recorte, obligatorio al editar). Un email aceptado por el panel puede dar 409 por unicidad; un email válido para el backend pero no para el panel (p. ej. con espacios internos) no podrá enviarse desde el panel.

## R8. Contraseña (creación y restablecimiento) y límite de bcrypt: PE-4

**Decisión**: se reutiliza `password-rules` de 005 (T038): `8 ≤ puntos de código ≤ 128`, confirmación igual; **sin** recortar, truncar ni transformar. Reglas de 005 que **no aplican**: "distinta de la actual" (la contraseña actual del destinatario se desconoce) y "actual no vacía" (no hay contraseña actual). La auditoría confirma que `password-rules` expone esas reglas por separado (`validateNewPassword`, `confirmationMatches`); si están acopladas a la actual, la separación es un cambio mínimo en 005 (DG-7).
- **Límite en bytes (PE-4)**: bcrypt `4.2.0` considera 72 **bytes**; la API acepta hasta 128 **caracteres**, así que hay contraseñas válidas para la API que superan 72 bytes (multibyte o largas). Comportamiento ante >72 bytes: **no verificado**; por lectura, esa versión no rechaza y usaría solo los primeros 72 bytes (a confirmar en ejecución). El panel **no trunca**, no aplica regla de bytes y no avisa mientras no haya decisión; la integración real (quickstart B-5) mide el comportamiento en bytes con cuentas descartables de la propia corrida. Si hay truncamiento silencioso, se lleva a **clarify** (decidir si el panel avisa o limita en bytes las contraseñas nuevas o restablecidas); no se asume.
- Alcance: afecta a creación y restablecimiento (cualquier contraseña que el panel envíe); no a verificar credenciales existentes (no hay regla nueva sobre contraseñas existentes).

## R9. Creación y 409

**Decisión**: formulario `CreateAccountForm` (usuario, email opcional, contraseña, confirmación; rol "Admin" fijo como texto, sin control). Validación local completa antes de enviar (R6–R8); el foco va al primer campo con error. Cuerpo: `{ username, password }` + `email` solo si se completó. **Nunca** `role`.
- 201 válido (`AdminAccount` con `rol === "Admin"` y `username` **igual** al enviado) → éxito. Otro rol o `username` → respuesta inválida (resultado no confirmado). Éxito: "Administrador creado"; se vacían y re-ocultan contraseñas; el formulario se cierra; foco al botón "Nueva cuenta"; `upsert` local + reconsulta.
- **409**: "El usuario o el email pueden estar en uso" (PG-2: el servidor no distingue). Se conservan usuario y email (no las contraseñas). Acción **"Comprobar usuario"**: `GET {username}` solo del usuario escrito: 200 → "Ese usuario ya existe"; 404 → "No existe una cuenta con ese usuario" y **sin** concluir que el email esté libre (texto adicional: "Si no es el usuario, revisá el email"); error de red → "No se pudo comprobar". Solo se ofrece si `manageable` (el usuario escrito ya pasó la validación, así que no contiene `/ ? # %`).
- Sin reintento automático. Un reintento manual es una operación nueva.
- 422 → mensaje por campo (R3); 403 → R3; otros 4xx → "No se pudo crear la cuenta"; red/5xx/201 inválido → incierto (R13).

## R10. Edición, desactivación y cambios concurrentes

**Decisión**: formulario `EditAccountForm` dentro del panel de la cuenta; baseline = cuenta confirmada (lista/detalle); borrador separado. `dirty` = `buildPatch` no vacío. Un refresco (detalle o lista) cambia el baseline pero **no** pisa un borrador sucio (como 005).
- **Aviso de desactivación** (FR-020): al cambiar el estado a Inactiva se muestra, junto al botón de guardar y asociado con `aria-describedby`, el texto "Esta persona no va a poder iniciar sesión de nuevo. Las sesiones que ya tenga abiertas pueden seguir activas hasta que venzan." Sin diálogo adicional (**DP-6b**: valor por defecto; si se aprueba un diálogo, solo se añade una confirmación previa al mismo envío). Reactivar no lleva aviso.
- 200 válido (mismo `adminId` y `username`) → "Cambios guardados"; el baseline pasa a la respuesta; `upsert` + reconsulta. 409 → "Ese email ya está en uso" (campo email). 404 → "Esa cuenta ya no existe": se cierra el panel, se descarta el borrador y se reconsulta la lista (cuenta eliminada por otro operador). 403/422/otros → R3.
- **Cambios concurrentes**: el detalle y la lista reflejan el estado del servidor al consultarse; si otro operador cambió la cuenta, el panel lo ve al reconsultar. La API no ofrece control de versión: el `PATCH` aplica solo los campos enviados (el cambio parcial reduce el pisado de campos ajenos). Documentado; no se bloquea nada.

## R11. Restablecimiento de contraseña (GA6)

**Decisión**: acción separada, **diálogo modal accesible** `ResetPasswordDialog` abierto desde el panel de una cuenta `manageable` (nunca para `protected`/`unmanageable`). Campos "Contraseña nueva" y "Confirmar contraseña nueva" (`PasswordField`, ocultos por defecto, `autocomplete="new-password"`). Advertencia visible **antes** del botón: "La persona afectada mantiene sus sesiones abiertas hasta que venza su token. Cambiar la contraseña no las cierra." Cuerpo: **solo** `{ password }`. Ni contraseña actual, ni confirmación, ni otros campos.
- 200 válido → "Contraseña restablecida" (en la región de estado de la página, **sin** mostrar la contraseña), vaciado, cierre del diálogo, foco al panel, `upsert` + reconsulta.
- **Resultado incierto** (red/5xx/200 inválido): el diálogo permanece con el texto "No pudimos confirmar si se cambió la contraseña. Puede que sí o puede que no. Podés volver a enviar el cambio (es una acción nueva) o cerrar y consultar con la persona afectada." **Sin** "Comprobar": ninguna lectura de la API muestra la contraseña ni su cambio (`AdminResponse` no tiene hash ni versión), y verificarla iniciando sesión con la cuenta afectada u otra queda **excluido** por la decisión Q-1. Mientras el diálogo siga abierto en estado incierto, las contraseñas se mantienen **solo en la memoria del componente** para permitir un reenvío manual; se vacían al cerrarlo, al salir de la pantalla y ante logout, vencimiento o cambio de administrador. El reenvío exige pulsar de nuevo "Restablecer contraseña".
- 403 protegido, 404, 422, otros → R3 / FR-040. Sin reintento automático.
- No ofrece "mostrar la contraseña generada" ni la genera: la elige el SUPERADMIN.

## R12. Eliminación

**Decisión**: `DeleteAccountDialog` (`role="alertdialog"`, atrapa el foco, Escape/"Cancelar" descartan, el foco vuelve al botón que lo abrió; **foco inicial en "Cancelar"**, DP-2 por defecto). Texto: identifica la cuenta ("Vas a eliminar a «{username}»"), "Esta acción es definitiva" y la advertencia de sesiones abiertas (FR-021). Sin escribir el usuario (DP-2). Nada se envía antes de confirmar. Mientras `submitting`, Cancelar/Escape/cierre están deshabilitados (la solicitud no se cancela: cancelar no demuestra que no se aplicó).
- 200 `{ deleted }` igual al `username` → "Administrador eliminado" **sin** afirmar cierre de sesiones (FR-023); `remove` local + reconsulta; se cierra el panel de esa cuenta; foco a la lista.
- 404 → "Esa cuenta ya no existe" + reconsulta (otro operador la eliminó). 403 protegido → "Esta cuenta está protegida y no se puede eliminar".
- Incierto: el diálogo muestra el estado incierto con "Comprobar" y "Cerrar". Tras una eliminación incierta, una repetición **pide confirmación nueva** (FR-029).
- El cuerpo `{ "deleted": username }` es el único campo; `created_by` de las cuentas creadas por la eliminada pasa a `NULL` en el servidor (no afecta al panel porque no lo muestra).

## R13. Resultados inciertos y verificación

**Regla**: `network`, `server` (5xx) o 2xx con cuerpo inválido en una **mutación** → `uncertain`: sin éxito, sin afirmar que no ocurrió, sin reintento automático. El 401 **no** es incierto (la autenticación falla antes de procesar): lo resuelve 001 (FR-030). Un 4xx (400/403/404/409/422) es respuesta del servidor y no es incierto. `aborted` por cierre/cambio de sesión descarta sin mensaje.

| Operación | ¿Comprobar? | Cómo (lectura `GET {username}`) | Qué concluye y qué no |
|---|---|---|---|
| Crear | Sí | 200 → "Existe una cuenta con ese usuario" (si no figuraba en la lista previa al envío: "Se creó la cuenta"); 404 → "No figura creada en este momento" | No excluye que una solicitud perdida se procese después; 200 con usuario ya listado antes no prueba que esta solicitud la creó |
| Editar | Sí | compara `email`/`is_active` con lo intentado: coinciden → "Los cambios figuran aplicados"; si no → "Los cambios no figuran aplicados en este momento" | Una coincidencia previa idéntica (otro operador) es indistinguible |
| Eliminar | Sí | 404 → "La cuenta figura eliminada"; 200 → "La cuenta todavía figura" | Igual salvedad |
| Restablecer contraseña | **No** | — | No hay lectura que pruebe el cambio; opciones: reenviar como operación nueva o consultar con la persona |
| Crear con 409 | "Comprobar usuario" | solo existencia de `username` | 404 **no** implica email libre |

Toda comprobación es una lectura manual (no automática), lleva identidad/generación y se descarta si la sesión cambió. Toda comprobación incluye la salvedad "es el estado en este momento". Tras comprobar, se reconsulta la lista. Que "Comprobar" requiera DP-5 (sin aprobar) afecta solo a crear/editar/eliminar inciertos (el 409 ya está decidido); si no se aprueba, quedaría solo "Actualizar".

## R14. Sesión, identidad, desmontaje y foco

- **401/vencimiento/logout/cambio de administrador**: aborta `sessionAbortSignal`, 001 limpia y desmonta (la `key` descarta borradores, contraseñas y resultados). Una respuesta tardía de otra generación o `adminId` no modifica nada; un 401 de generación anterior no cierra la sesión vigente (001 FR-019c).
- **Abandono de la pantalla con una mutación en vuelo de la sesión vigente**: la solicitud **no se aborta** al desmontar (solo la lectura de lista/detalle se aborta); como la lista vive en el componente y se reconsulta al abrir la sección, no hay estado que actualizar ni mensajes; el resultado queda en el servidor. Limitación conocida: si el operador vuelve a abrir la sección antes de que el servidor procese la solicitud, la lista puede no reflejarla hasta "Actualizar". Se documenta; **abortar la solicitud no es evidencia de que no se aplicó**.
- **Foco**: al abrir un panel → su encabezado; al cerrar un diálogo → el control que lo abrió; tras eliminar → encabezado de la lista; tras crear → "Nueva cuenta"; error de cliente → primer campo con error; resultados en `role="status"` (éxito) y `role="alert"` (error/incierto).
- **Permiso**: el guard de 001 (`RequireRole`) decide; `AdminsPage` no define otro y **no dispara ninguna consulta** si no está montada (un Admin va a `/acceso-denegado`).

## R15. Secretos y limpieza

Las contraseñas existen solo en el estado del componente del formulario o diálogo. Matriz en `data-model.md` §9. Reglas: `onSubmit` siempre con `preventDefault`; sin `console.*` en `src/admins/**` ni `src/api/**` (lint, DG-6/005 SP-7); `ApiError` no retiene cuerpo; los reporteros de prueba redactan valores de campos de contraseña; sin contraseñas en URL, `history`, `localStorage`, `sessionStorage`, IndexedDB ni cookies; `autocomplete="new-password"`; el `input` de un 422 simulado nunca aparece en el DOM ni en el registro. El cliente nunca calcula hashes (Principio III).

## R16. UI y accesibilidad

Ver `contracts/admins-ui.md`. Resumen: tarjetas apiladas desde 320 px (grilla de dos columnas desde ~960 px), panel de cuenta debajo de la lista en pantallas angostas y a un costado en anchas; etiquetas visibles; errores asociados (`aria-describedby`, `aria-invalid`); estados con texto además de color; diálogos con foco atrapado; acciones de fila con nombre accesible que incluye el usuario; todos los textos en español, sin términos internos.

## R17. Pruebas

Dos niveles separados (Principio VIII): **A. Mocks** (Vitest + RTL + user-event + MSW + vitest-axe, bajo G-TEST de 001) y **B. Integración real** contra APIAdmin (`tests/integration-real/`, con bandera `E2E_ALLOW_MUTATIONS=1`, URL de pruebas y credenciales del SUPERADMIN de pruebas por variables de entorno; cuentas descartables por `runId`; limpieza solo de las registradas por la corrida, verificando rol `Admin` y prefijo; nunca preexistentes ni el SUPERADMIN). Las pruebas de permisos usan el criterio de la spec: una cuenta sin permisos **nunca** lee información restringida ni muta (respuesta 403, o 422 por validación previa), comprobado después con el SUPERADMIN. Ver `quickstart.md` y la matriz de `plan.md`.

## R18. Dependencias externas verificadas

Matriz con impacto, responsable, trabajo que avanza, qué se bloquea y evidencia de cierre: `plan.md` §Dependencias. Nada se declara resuelto por mocks.

## R19. Sin dependencias nuevas

Se usan las de 001/005 (React, TypeScript, Vite, React Router; Vitest, RTL, user-event, MSW, vitest-axe bajo G-TEST). Sin biblioteca de formularios, de validación, de tablas ni de caché de consultas (las contraseñas no deben pasar por cachés). El diálogo modal usa el elemento `<dialog>` o el patrón de 001 si existe; si 001 no lo define, se implementa un componente mínimo de diálogo accesible (foco atrapado, Escape, retorno del foco) en `src/components/` sin biblioteca. Constitución II: sin abstracciones sin uso real.
