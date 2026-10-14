# Research: 005-perfil-admin

**Fecha**: 2026-10-14. Fase 0 de `/speckit-plan`. Decisiones técnicas de diseño; no certifican implementación ni ratificación de la constitution. **Actualizado el 2026-10-14 con las decisiones de clarify del usuario** (sin aprobación del equipo completo): Q-1 = B (cierre local tras cambiar la contraseña),
Q-2 (email obligatorio, recortado y con formato básico), DP-1 a DP-4 confirmadas con sus precisiones, A-3 fuera del alcance y condiciones de dependencias externas y pruebas reales. No quedan decisiones de producto abiertas; subsiste una condicional (límite de bytes de bcrypt, R8).

## R1. Base reutilizada y estado real del repositorio

**Decisión**: 005 se monta sobre 001 (sesión, generación, cliente, rutas, layout, componentes de formulario). No agrega dependencias de runtime.

**Evidencia**: `FrontAdmin/` no tiene `package.json`, `tsconfig` ni `.tsx`: 001 existe solo como diseño. Interfaces verificadas en el diseño de 001: `data-model.md` §1 (estados de sesión), §3 (`AdminProfile`
en memoria), §4 (`ApiError.kind`), §6 (`AuthenticatedSessionSnapshot`, `requestProtected` **solo GET**); `contracts/ui-routes.md` (rutas); `plan.md` §3–§7 y estructura (`src/session/{machine,storage,SessionProvider}`,
`src/api/{client,errors,adapters/admins}`, `src/components/form/{TextField,PasswordField,Button,Alert}`, `src/app/destinations.ts`); `specs/002-analiticas-actividad/contracts/session-integration.md` §2–§4.
001 **no nombra** los hooks de lectura de sesión ni define una operación para actualizar el perfil: se referencian por rol y se registran en `contracts/shared-changes.md`.

**Alternativas descartadas**: segundo almacén de sesión o copia propia del perfil (viola la spec FR-002 y Principio III); cliente `fetch` propio para los `PATCH` (rompe el punto único de Bearer, generación y errores, 001 FR-015).

## R2. Contrato verificado leyendo el backend (no ejecutado)

Fuentes: `APIAdmin/FastApi/service/app/routers/admin_router.py`, `repositories/admin_repository.py`, `core/security.py`, `services/auth_service.py`, `main.py`, `requirements.txt`, `tablaGeneralAdmin.sql`
(`admin_users`) y `docs/openapi-apiadmin.json`.

| Aspecto | Hallazgo |
|---|---|
| Identidad | Las tres operaciones usan `username` del token (`require_admin_session`); no existe parámetro de cuenta: el panel no puede apuntar a otra |
| `GET /me` | `AdminResponse` (`admin_id`, `username`, `email?`, `rol`, `is_active`, `created_by?`, `created_at`); 404 si la fila no existe (admin de `.env` o cuenta eliminada) |
| `PATCH /me` | `UpdateMeRequest{email?: str ≤255}`; `model_dump(exclude_unset=True)`: `{}` → 422 texto; `{"email": null}` borra; sin validación de formato; `UNIQUE(email)` → 409 `"El email ya esta en uso"`; 400 si la cuenta no está en BD; 200 con `AdminResponse` completo |
| `PATCH /me/password` | `ChangePasswordRequest{current_password 1..128, new_password 8..128}`; orden: 400 (no en BD) → 403 (inactiva o actual incorrecta, mismo texto) → 422 texto (igual a la actual) → actualiza `password_hash` → 200 `{"updated": username}` |
| 422 de Pydantic | `detail` lista `[{type, loc, msg, input, ctx}]`: **incluye `input` con el valor enviado** (la contraseña) |
| Token | HMAC sin estado, `{username, exp}`; no depende de la contraseña ni hay lista de revocación ni endpoint de logout: **sigue válido tras el cambio** (aquí y en otras pestañas) hasta `exp` |
| Autenticación | `require_admin_session` no consulta la BD: un token de cuenta eliminada o inactiva sigue pasando; el efecto lo ve `GET /me` (404 / `is_active: false`) |
| Hash | bcrypt (`4.2.0` fijado); el servidor genera y verifica; el panel nunca lo ve |
| Errores 5xx | `{"detail":"internal_error"}` |

El contrato compartido (§3, §10) y el OpenAPI coinciden con el código salvo los puntos ya registrados en la spec ("Diferencias detectadas"). Nada se declara resuelto sin evidencia real (quickstart B).

## R3. Un solo perfil: el compartido de 001

**Decisión**: el **perfil confirmado** es el `AdminProfile` en memoria de 001 (data-model §3). La pantalla **no** guarda otra copia: lo lee y lo actualiza mediante la interfaz compartida. Localmente solo conserva el
estado de la carga (`idle`/`loading`/`ready`/`error` + si es carga inicial o refresco), los borradores y el estado de cada operación.

**Cambio mínimo en 001 (DEP-2)**: (a) lectura del perfil del administrador autenticado; (b) evento `PROFILE_UPDATED` en `machine.ts` con `applyProfile(profile, { expectedGeneration, expectedAdminId })`: se acepta solo en
`authenticated`, con la generación y el `adminId` vigentes; revalida FR-010 a FR-013 (rol exacto, `is_active`); no incrementa la generación ni cambia el estado si el perfil sigue válido; si resulta inválido (rol
desconocido o `is_active: false`) aplica el rechazo de 001 (FR-011/FR-013). **No** persiste el email: `storage.ts` sigue guardando solo `username` y `rol` (001 data-model §2).

**Alternativas**: re-consultar siempre `/me` tras un `PATCH` (innecesario: el 200 trae el perfil completo; se mantiene como camino de verificación, R7); estado propio de perfil en la página (copia independiente).

## R4. Orden de respuestas y consultas

**Decisión** (DP-2 confirmada: consulta al abrir, con el tratamiento de sesión y errores de 001): al abrir la pantalla se consulta `GET /me` y su resultado se aplica con `applyProfile`. Reglas:

- **Una consulta de perfil vigente**: una nueva consulta (reintento, verificación) aborta la anterior y toma un `requestId` mayor.
- **Época del perfil**: contador `profileEpoch` local a la pantalla. Se incrementa al **enviar** un `PATCH /me` y al **terminar** (éxito, error o incierto). Una consulta captura la época al empezar y su respuesta se
  aplica solo si la época no cambió: una consulta que solapa un `PATCH` de email **nunca** sobrescribe el resultado nuevo. "Reintentar" y "Verificar" están deshabilitados mientras haya un `PATCH` de email en curso.
- **Fallo posterior no degrada la confirmación**: una falla al reconsultar tras un `PATCH` confirmado se muestra como error del refresco (no bloqueante) y **no** altera ni retira el mensaje de éxito ni el perfil confirmado.
- Las lecturas se abortan al desmontar la pantalla; los `PATCH` **no** (R5).

## R5. Identidad de operación, cancelación y sesión

**Decisión**: cada operación captura `OpIdentity { generation, adminId, opId }` al iniciar. Al resolverse (éxito o error, ya normalizado por el cliente de 001) se compara con el snapshot **vigente leído de una referencia**
(no del cierre): si cambió la generación o el `adminId`, se descarta sin tocar el perfil compartido, los mensajes ni los borradores. `opId` es monótono por formulario; con el envío bloqueado mientras hay una operación en curso,
solo la última puede cambiar el estado del formulario.

- Los `PATCH` no se cancelan al desmontar (no se puede garantizar que el servidor no los procese, y cancelar no prueba que no se aplicó): su respuesta de la sesión vigente actualiza el perfil compartido sin mensajes (spec FR-030).
- Logout, expiración, 401 y nuevo login abortan la señal de la generación (`sessionAbortSignal`); una operación abortada por eso termina como `aborted` y se ignora: **nunca** se interpreta como "no se aplicó".
- La pantalla se monta con `key={generation + ":" + adminId}`: cualquier cambio de identidad desmonta formularios y descarta borradores y contraseñas.

## R6. Cliente y errores (cambios mínimos en 001)

**Decisión**: el cliente protegido de 001 se extiende con una operación de escritura (DEP-3), por ejemplo `requestProtectedMutation(path, { method: "PATCH", body, expectedGeneration, signal?, forbidden: "caller" })`,
que **conserva** Bearer, `X-Client-Timezone`, composición con `sessionAbortSignal`, comparación de generación antes y después, 401 único y normalización a `ApiError`. La opción `forbidden: "caller"` garantiza que un 403
se devuelve al llamador **sin** efectos globales (ni redirección ni mensaje de "falta de permiso"): es la excepción que 001 FR-017 delega a la feature.

**Normalización segura (DEP-4)**: el cliente convierte el cuerpo de error a `{ kind, fieldErrors: { field, code }[] | null, textDetail: boolean }` **en el momento del parseo** y descarta `input`, `msg`, `ctx` y el
cuerpo crudo: el objeto `ApiError` no conserva el cuerpo (no hay `cause` con la respuesta), de modo que ninguna contraseña pueda llegar a consola, trazas, error boundaries ni herramientas. `field` sale del último elemento de `loc`; `code`, del `type`
de Pydantic. Un `detail` texto se traduce por **endpoint**: en `PATCH /me/password` un 422 de texto equivale a "nueva igual a la actual" (único caso documentado); en `PATCH /me`, a "cuerpo vacío" (no alcanzable desde la UI).

**Alternativas**: leer el cuerpo en la página (duplica el parseo y filtra secretos hacia la UI); comparar el texto del servidor para decidir el mensaje (frágil y expone el idioma/redacción del backend).

## R7. Formulario de email: borrador, éxito e incertidumbre

**Modelo**: `draft: string | null` (`null` = pristino, ligado al perfil). Una vez editado, `dirty = trim(draft) !== (profile.email ?? "")`. El perfil confirmado y el borrador nunca se mezclan: un refresco cambia el
valor "guardado" pero **no** sobrescribe un borrador sucio ni su texto (spec FR-010).

**Flujo**: `trim` → validar → emitir `PATCH /me` con cuerpo `{ email }` únicamente → **éxito solo con 200 y `AdminResponse` válido de la misma cuenta** (`adminId` y `username` iguales) → `applyProfile` y mensaje "Email actualizado". Errores por campo según spec FR-015.
Resultado **incierto** (red, 5xx o 200 inválido): estado `uncertain` con "Verificar" (DP-3 aprobada): reconsulta `GET /me`; si el perfil devuelto trae el email escrito se informa que figura aplicado; si no, el borrador queda intacto. "Verificar" **no repite el `PATCH` y nunca reemplaza el texto del borrador**;
reintentar el guardado es una operación nueva y manual.

**Política de email (Q-2, cerrada)** — módulo `email-policy` con funciones puras:
- `normalize(raw)`: recorta solo espacios (y caracteres de espacio Unicode) del inicio y del final; **no** toca espacios internos ni mayúsculas.
- `validate(trimmed)`: en orden — (a) no vacío → "Ingresá tu email"; (b) formato básico → "Ingresá un email válido"; (c) ≤ 255 caracteres, contados por puntos de código → "El email no puede superar los 255 caracteres".
- Formato básico (no RFC): sin espacios ni caracteres de control; exactamente una `@`; parte local y dominio no vacíos; el dominio tiene al menos un punto interior (sin punto al inicio, al final ni consecutivos). **No** restringe proveedores ni dominios y **no** verifica por correo. La expresión exacta se fija en tareas y debe ser equivalente a estas propiedades.
- `toRequestValue`: devuelve siempre el texto recortado y válido; **nunca** `null` ni `""` (el email no se puede quitar).

**Compatibilidad con el contrato**: todo valor que supera la política es un string ≤ 255 caracteres, por lo que el backend lo acepta (el conjunto del panel está incluido en el del backend). Diferencias a documentar (spec "Diferencias detectadas"): el backend acepta `null`, `""`, valores sin formato y con espacios, y el panel los rechaza o recorta;
la unicidad del backend distingue mayúsculas y el panel no las normaliza (puede existir `A@x.com` y `a@x.com`); una cuenta puede tener hoy un email nulo o sin formato (se muestra tal cual, sin validar). El conteo es en caracteres (Pydantic y `VARCHAR(255)`), no en bytes.

## R8. Formulario de contraseña

**Estado**: tres valores efímeros y su visibilidad, en estado local del componente (reducer propio de la pantalla). No hay contexto, caché de consultas, almacenamiento, ni snapshot de sesión que los contenga.

**Validación local** (función pura `password-rules`): confirmación = nueva; nueva de **8 a 128** caracteres (puntos de código); nueva ≠ actual; actual no vacía (sin reglas de creación ni límites que impidan verificar una credencial existente). Solo se envían `current_password` y `new_password`. **Ninguna contraseña se recorta, trunca ni transforma.**

**Resultados** (spec FR-019 a FR-022): 200 con cuerpo válido (`updated` texto) → **cierre local** (abajo); 403 → error de campo "actual incorrecta" (sin efectos globales, R6); 422 → mensajes fijos por campo/código; 400 → "cuenta no permite cambiar la contraseña"; 401 → 001;
red/5xx/200 inválido → **no confirmado** (R10): sin éxito, sin cierre y sin automatismo; los campos se conservan en memoria para un reintento **manual**; `aborted` → ignorar.

**Cierre local tras el éxito (Q-1 = B, cerrada)**: con un 200 válido y la identidad vigente, el flujo es: (1) vaciar y re-ocultar los tres campos; (2) invocar el cierre de sesión de 001 con motivo `passwordChanged` (DEP-6), que limpia credencial y datos del administrador **de la pestaña actual**, aborta la señal de la generación (las demás solicitudes de esa
sesión se descartan), incrementa la generación y navega a `/login` con `replace`; (3) el login muestra "Cambiaste tu contraseña. Ingresá nuevamente". Es solo local: el token **no se revoca**, las otras pestañas y dispositivos conservan su token válido hasta `exp` (R2, PE-2) y **ningún texto ni prueba lo presenta como revocación del servidor**.
Si el usuario abandonó la pantalla con el cambio en vuelo y llega un 200 válido de la sesión vigente, también se aplica el cierre local (consecuencia de Q-1; el cambio ya ocurrió en el servidor). Ante una falla de conexión con resultado desconocido no hay éxito ni cierre ni repetición automática.

**Límite de bcrypt (PE-4, condicional)**: el límite relevante es de **72 bytes UTF-8**, no de caracteres. En la integración real se verifica el comportamiento con 72, 73 y 128 bytes (ASCII y multibyte) y se documenta; el panel **no trunca** y **no agrega reglas** a la contraseña actual. Si se confirma un truncamiento silencioso, si el panel debe avisar o limitar la nueva contraseña en bytes se lleva a clarify.

## R9. Secretos

- **Ubicación**: solo el estado del componente. `type="password"` por defecto; mostrar/ocultar alterna a `text` con `aria-pressed` y estado anunciado (reutiliza `PasswordField`, DEP-5).
- **Envío**: `onSubmit` con `preventDefault()` siempre (sin envío nativo): la contraseña no puede terminar en la URL.
- **Limpieza**: al éxito, desmontaje, cambio de `key` de identidad, logout, expiración y 401; al re-ocultar se restablece la visibilidad.
- **Sin rastros**: regla de lint `no-console` en `src/profile/` y en el cliente; sin `console` en manejadores de error; `ApiError` sin cuerpo (R6); sin biblioteca de caché de consultas ni `devtools`; mensajes de error construidos solo desde tablas fijas; sin `localStorage`/`sessionStorage`/IndexedDB.
- **Atributos**: `autocomplete="current-password"` / `"new-password"` permiten a un gestor de contraseñas del usuario; el panel no los lee.
- **Pruebas**: espías sobre `console`, almacenamientos y `history`/`location` verifican la ausencia de contraseñas en cada escenario.

## R10. Mensajes y resultado incierto

- **Tabla de mensajes** única (`copy.ts`/`error-messages`): cada `kind`+`field`+`code` → texto fijo en español; ningún texto del servidor se muestra (spec FR-020, FR-034).
- **Incierto (red/5xx/200 inválido)**: email → "No pudimos confirmar si tu email se actualizó. Podés verificarlo antes de intentar otra vez" + "Verificar" (reconsulta `/me`; no repite el `PATCH` ni toca el borrador). Contraseña → el panel **no verifica** (no hay endpoint de comprobación y está decidido no enviar credenciales ni simular otro cambio) y **no ofrece "Verificar"**: explica la situación y las opciones:
  "No pudimos confirmar si tu contraseña se cambió. Puede que sí se haya aplicado. Podés intentarlo de nuevo (si la contraseña actual figura como incorrecta, probá con la nueva) o cerrar sesión e ingresar con tu contraseña nueva; si no funciona, ingresá con la anterior" (**redacción propuesta**, a confirmar en la revisión de textos). La cancelación o el `aborted` nunca se presentan como evidencia de que no se aplicó.
- Conexión y servidor se distinguen por texto; ninguno cierra la sesión (001 FR-018).

## R11. Presentación y accesibilidad

Reutiliza layout, tokens (crema, azul oscuro, celeste) y `TextField`/`PasswordField`/`Button`/`Alert` de 001. Estructura: `h1` "Mi perfil"; sección de datos (lista de definiciones: usuario y rol como solo lectura con el texto "No se puede modificar desde aquí"; email editable);
dos formularios separados con `fieldset`/`legend`. Se muestran solo `username`, `email` y `rol` (DP-4). Errores asociados con `aria-describedby`/`aria-invalid`; foco al primer campo con error tras una validación local rechazada; regiones `role="status"`/`role="alert"` para carga, envío, éxito e incierto, sin mover el foco; botón con estado
ocupado; una columna desde 320 px sin desplazamiento horizontal de la página.

## R12. Verificación

Vitest + RTL + user-event + MSW + `vitest-axe` (heredados de 001, bajo G-TEST). Dos niveles: (a) **mock**: validadores, adapters, reducers de operación, formularios, concurrencia y sesión; (b) **integración real** contra `APIAdmin/FastApi` en entorno de pruebas, con habilitación **explícita** (bandera y URL de pruebas) y cuentas descartables
**identificadas por corrida** (nombre con prefijo y `runId` únicos, registradas por el arnés al crearlas). La limpieza elimina **únicamente** las cuentas que esa corrida creó (lista del arnés; verifica además rol `Admin` y prefijo antes de borrar): **nunca** cuentas preexistentes ni el `SUPERADMIN`. Las credenciales de prueba salen de variables de entorno y las contraseñas se generan en tiempo de ejecución; no se incluyen en documentos, logs, reportes ni resultados
(reporteros con redacción). El cambio de contraseña se prueba solo con esas cuentas. Una prueba con mock no prueba códigos de error, CORS de `PATCH`, comportamiento del token ni el límite de bytes de bcrypt.

## R13. Ruta y navegación

**DP-1 confirmada**: ruta `/perfil` protegida con `RequireSession` para `Admin` y `SUPERADMIN`, y entrada de menú "Mi perfil" activa en `destinations.ts`, alineada con la navegación de 001 (`/administradores` para 006 queda aparte). Es un cambio mínimo en el contrato de navegación de 001 (SP-1/DEP-1): 001 prevé el destino pero no su ruta y **sus documentos aún no se actualizaron**.

## Cierre de Fase 0

Sin decisiones de producto abiertas. Cerradas por el usuario el 2026-10-14: Q-1 = B, Q-2, DP-1 a DP-4 (con las precisiones indicadas) y A-3 (sin advertencia al abandonar con un borrador de email). Condicional: el límite de bytes de bcrypt (R8). Pendientes externos: P1 (incluido `PATCH`), PE-1 (**bloquea producción**), PE-2 (limitación documentada), PE-3, PE-4 y P6/D5.
