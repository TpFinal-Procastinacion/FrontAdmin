# Data Model (estado del cliente): 005-perfil-admin

Estado solo en memoria del navegador. **Nada se persiste** (el email y las contraseñas no se guardan; 001 persiste solo credencial, `expires_at`, zona y `username`/`rol`). Los tipos completan los de 001
(`AdminProfile` §3, `ApiError.kind` §4, `AuthenticatedSessionSnapshot` §6); los nombres de archivo son propuestos y se ajustan al árbol final de 001. Actualizado con las decisiones de clarify del 2026-10-14 (Q-1 = B, Q-2, DP-1 a DP-4); no quedan partes abiertas.

## 1. Perfil compartido (propiedad de 001)

```ts
type AdminProfile = {              // 001 data-model §3, adaptado desde AdminResponse
  adminId: number; username: string; email: string | null;
  rol: "SUPERADMIN" | "Admin"; isActive: boolean;
};                                  // 005 solo muestra username, email y rol (DP-4); no necesita created_at

// Interfaz que 001 debe exponer (DEP-2); 005 no crea otra copia
type ProfileAccess = {
  profile: AdminProfile | null;    // solo en `authenticated`
  applyProfile(next: AdminProfile, guard: { expectedGeneration: number; expectedAdminId: number }): "applied" | "discarded" | "rejected";
};
```

- `applyProfile`: `discarded` si el estado no es `authenticated` o la generación/`adminId` difieren; `rejected` si `next` incumple FR-010 a FR-013 de 001 (rol desconocido, `is_active: false`) y 001 aplica su rechazo; `applied` en otro caso.
- No incrementa la generación. No persiste `email`.

Cierre local tras cambiar la contraseña (DEP-6; Q-1 = B), operación de 001:

```ts
type EndSession = (reason: "passwordChanged") => void;   // limpia credencial y datos de la pestaña, aborta la generación, generation++ y navega a /login con el aviso
```

## 2. Identidad de operación

```ts
type OpIdentity = { generation: number; adminId: number; opId: number };
// opId monótono por formulario; el snapshot vigente se lee de una referencia, no del cierre.
type Settle = "accepted" | "discardedStale";   // stale = generación/adminId/opId ya no vigentes
```

La pantalla se monta con `key = `${generation}:${adminId}``: un cambio de identidad desmonta formularios y descarta borradores, contraseñas y resultados.

## 3. Carga del perfil

```ts
type ProfileLoad =
  | { kind: "loading"; initial: boolean; requestId: number; epoch: number }
  | { kind: "ready" }                                  // el perfil confirmado está en ProfileAccess
  | { kind: "error"; error: "network" | "server" | "invalidResponse"; initial: boolean };
```

Reglas:
- `initial: true` (primera carga de la pantalla): sin perfil válido **no** se muestran formularios; `error` ofrece "Reintentar".
- `initial: false` (refresco, "Verificar"): el perfil confirmado se mantiene visible; un `error` se muestra como aviso **no bloqueante** y no cambia el estado de ninguna operación.
- 401 → 001 (cierre único). 404, rol desconocido e `is_active: false` → `applyProfile`/001 los rechaza (FR-009 de la spec); no son un estado de la pantalla.
- Una sola consulta vigente: una nueva aborta la anterior (`requestId` mayor). Se aplica solo si `epoch` no cambió (ver §6).

## 4. Estado de operación (uno por formulario)

```ts
type OperationState =
  | { kind: "idle" }
  | { kind: "submitting"; op: OpIdentity }
  | { kind: "success" }                                 // solo email; el éxito de contraseña dispara el cierre local y no deja estado visible
  | { kind: "fieldError"; field: "email" | "currentPassword" | "newPassword" | "confirm"; code: string }
  | { kind: "error"; error: "network" | "server" | "client" | "accountNotEditable" }
  | { kind: "uncertain"; cause: "network" | "server" | "invalidBody" };   // resultado no confirmado
```

Transiciones (comunes a ambos formularios):

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> submitting: enviar (válido en cliente)
  submitting --> success: 200 con cuerpo válido (email: perfil de la misma cuenta)
  submitting --> closing: 200 válido (contraseña): cierre local de 001
  submitting --> fieldError: 403 (contraseña) / 409 / 422 / validación del servidor
  submitting --> error: 400 / otros 4xx
  submitting --> uncertain: red / 5xx / 200 de cuerpo inválido
  submitting --> idle: aborted o identidad/opId obsoleto (se descarta)
  fieldError --> idle: el usuario edita el campo
  error --> idle: el usuario edita
  uncertain --> idle: el usuario edita, verifica (email) o reintenta manualmente
  success --> idle: el usuario edita
  closing --> [*]: sesión local cerrada, login con aviso
```

- `submitting` deshabilita el envío (clic y Enter): una sola solicitud por operación.
- **Sin reintento automático** en ninguna transición. `uncertain` nunca afirma que el cambio no ocurrió ni muestra éxito ni cierra la sesión.
- `closing` (solo contraseña): vaciar campos y llamar a `EndSession("passwordChanged")`; no es un estado de la pantalla.
- 401 vigente no es un estado: 001 cierra la sesión y la pantalla se desmonta.

## 5. Formulario de email

```ts
type EmailForm = {
  draft: string | null;            // null = pristino (ligado a profile.email)
  op: OperationState;
  verify: { kind: "idle" } | { kind: "checking" } | { kind: "appliedConfirmed" } | { kind: "notApplied" };
};
```

- `dirty`: pristino (`draft = null`) → `false`; editado → `trim(draft) !== (savedEmail ?? "")`. "Guardar email" habilitado solo con `dirty` y `op ≠ submitting`.
- **Política de email (Q-2 cerrada)**, funciones puras: `normalize` = recorte de espacios del inicio y del final (no toca internos ni mayúsculas); `validate(trimmed)` en orden: no vacío → formato básico → ≤ 255 caracteres (puntos de código); `toRequestValue` devuelve el texto recortado y válido, **nunca `null` ni `""`**. Formato básico: sin espacios ni caracteres de control, una sola `@`, parte local y dominio no vacíos, dominio con un punto interior (sin punto al inicio, al final ni consecutivos); sin restricción de proveedores ni verificación por correo.
- Cuerpo enviado: `{ email: <valor recortado y válido> }` únicamente.
- Éxito: 200 + `AdminResponse` válido con `adminId`/`username` iguales a la sesión → `applyProfile(next, guard)`; `draft` vuelve a `null`; mensaje "Email actualizado".
- `uncertain` → "Verificar" (DP-3 aprobada): `GET /me` con época nueva; no repite el `PATCH`; **nunca modifica el texto de `draft`**. Si `profile.email` coincide con el borrador recortado → `appliedConfirmed`; si no → `notApplied` y el borrador queda intacto.
- Un refresco del perfil cambia `savedEmail` pero **no** `draft` sucio.

## 6. Orden de respuestas (`profileEpoch`)

`profileEpoch` es un contador local a la pantalla.

| Evento | Efecto |
|---|---|
| Se envía un `PATCH /me` | `epoch++`; "Reintentar" y "Verificar" quedan deshabilitados |
| El `PATCH /me` termina (éxito, error o incierto) | `epoch++`; se habilitan de nuevo |
| Empieza una consulta | captura `epoch` y aborta la consulta anterior |
| Llega una consulta | se aplica solo si `epoch` capturado = `epoch` actual y la identidad (§2) sigue vigente; si no, se descarta |

Garantía: una consulta que solapa un `PATCH` de email nunca sobrescribe el resultado confirmado ni lo degrada. El `PATCH /me/password` no modifica el perfil: no incrementa la época.

## 7. Formulario de contraseña

```ts
type PasswordForm = {
  current: string; next: string; confirm: string;      // solo memoria del componente
  visible: { current: boolean; next: boolean; confirm: boolean };   // todas false por defecto
  op: OperationState;
};
```

Validación local (`password-rules`, pura): `confirm === next`; `8 ≤ length(next) ≤ 128` en puntos de código; `next !== current`; `current` no vacía. Cuerpo enviado: `{ current_password, new_password }` únicamente; **sin** `confirm`.

Mapeo de errores (clave → campo y mensaje fijo; nada del servidor llega a la UI):

| Origen | Campo / estado | Mensaje fijo |
|---|---|---|
| Cliente: `confirm ≠ next` | `confirm` | "Las contraseñas nuevas no coinciden" |
| Cliente: `next` < 8 o > 128 | `newPassword` | "La contraseña nueva debe tener entre 8 y 128 caracteres" |
| Cliente: `next = current` | `newPassword` | "La contraseña nueva debe ser distinta de la actual" |
| Cliente: `current` vacía | `currentPassword` | "Ingresá tu contraseña actual" |
| 403 | `currentPassword` | "La contraseña actual es incorrecta" |
| 422 texto | `newPassword` | "La contraseña nueva debe ser distinta de la actual" |
| 422 lista, `loc` = `new_password` | `newPassword` | "La contraseña nueva debe tener entre 8 y 128 caracteres" |
| 422 lista, `loc` = `current_password` | `currentPassword` | "La contraseña actual no es válida" |
| 400 | `error: accountNotEditable` | "Tu cuenta no permite cambiar la contraseña desde el panel" |
| 200 con cuerpo inválido | `uncertain` (`invalidBody`) | sin éxito ni cierre de sesión |
| red / 5xx | `uncertain` | textos de `research.md` R10 (conexión ≠ servidor); explican la situación y las opciones; sin "Verificar" para la contraseña |

- **Éxito (Q-1 = B, cerrada)**: 200 con cuerpo válido (`updated` texto) y la identidad vigente → vaciar y re-ocultar los tres valores y llamar a `EndSession("passwordChanged")`: cierre **local** de la pestaña, login con "Cambiaste tu contraseña. Ingresá nuevamente". No revoca el token ni cierra otras pestañas y no se presenta como revocación. Si la pantalla ya se abandonó pero la respuesta es de la sesión vigente, también se aplica.
- **Sin confirmación** (red/5xx/200 inválido): sin éxito, sin cierre y sin reintento automático.
- Las contraseñas no se recortan, truncan ni transforman. La longitud de la nueva se mide en caracteres (puntos de código) para 8..128; el límite de bcrypt es en **bytes** (PE-4) y no se aplica en el cliente.
- **Limpieza**: al éxito, al desmontar, al cambiar la identidad (`key`), en logout/expiración/401. No se guarda nada fuera del estado del componente.

## 8. Error normalizado del cliente (propiedad de 001; requisito DEP-4)

```ts
type FieldErrorCode = string;                       // `type` de Pydantic (p. ej. "string_too_short")
type NormalizedApiError = {
  kind: "network" | "unauthorized" | "forbidden" | "notFound" | "validation" | "server" | "invalidResponse" | "aborted" | "conflict" | "badRequest";
  fieldErrors: { field: string | null; code: FieldErrorCode }[] | null;   // lista 422
  textDetail: boolean;                              // 422 con detail texto
};
// NUNCA contiene: input, msg, ctx, cuerpo crudo, cause con la respuesta.
```

`conflict` (409) y `badRequest` (400) se suman a la taxonomía de 001 §4 (hoy solo `validation`, `forbidden`, etc.) o se derivan del `status` expuesto: cambio mínimo registrado en `contracts/shared-changes.md`.

## 9. Matriz de limpieza

| Evento | Contraseñas | Borrador de email | Resultado/mensajes | Perfil compartido |
|---|---|---|---|---|
| Éxito de contraseña | se vacían | se descarta (cierre local de la pestaña) | ninguno en pantalla; aviso en el login | 001 lo limpia con la sesión local |
| Éxito de email | se mantienen | `draft = null` | éxito | actualizado (guardado) |
| Abandonar la pantalla | se vacían | se descarta | se descartan | se conserva (sesión) |
| Cambio de identidad (`key`) / logout / expiración / 401 | se vacían | se descarta | se descartan; respuestas tardías descartadas | lo gestiona 001 |
| Respuesta tardía de otra sesión | — | — | no muestra nada | no se modifica |
| `PATCH` en vuelo al abandonar (sesión vigente) | — | — | sin mensajes | actualizado si 200 válido |
