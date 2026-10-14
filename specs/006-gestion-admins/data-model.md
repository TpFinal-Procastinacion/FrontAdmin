# Data Model (estado del cliente): 006-gestion-admins

Estado **en memoria** de la pantalla `/administradores`. Nada se persiste en el navegador. Los tipos son de diseño (no hay código todavía); los nombres se ajustan al árbol final de 001/005. Lo recibido de la API (`AdminResponse`) se separa de los modelos de formulario.

## 1. Datos recibidos y cuenta de vista

```ts
// Forma validada de AdminResponse (se valida desde `unknown`; FR-008). Se descartan created_by y created_at.
type AdminAccount = {
  adminId: number;                 // entero; solo para validar que PATCH/DELETE responden por la misma cuenta
  username: string;
  email: string | null;
  rol: "SUPERADMIN" | "Admin";     // cualquier otro valor => respuesta inválida
  isActive: boolean;
};
// NUNCA existen en el modelo: password_hash, token, created_by, created_at.

type AccountAccess = "manageable" | "protected" | "unmanageable";
// protected     : rol === "SUPERADMIN"
// unmanageable  : username con / ? # % (FR-041) o exactamente "me" (PT-1)
// manageable    : resto (rol "Admin")
```

`accountAccess(account)` es función pura. Solo una cuenta `manageable` puede producir una ruta (`accountPath`) o una solicitud con su `username`.

## 2. Identidad de operación (reutilizada de 005 `operation.ts`)

```ts
type OpIdentity = { generation: number; adminId: number; opId: number };   // opId monótono por operación
type Settle = "accepted" | "discardedStale";
```

La pantalla se monta con `key = `${generation}:${adminId}``; el snapshot vigente se lee de una **referencia**. Respuesta con identidad distinta → `discardedStale` (no modifica lista, detalle, mensajes ni borradores).

## 3. Carga de la lista

```ts
type ListLoad =
  | { kind: "loading"; requestId: number; epoch: number }                 // primera carga o reintento; sin datos válidos
  | { kind: "ready"; accounts: AdminAccount[]; staleNotice: null | "refreshFailed" }
  | { kind: "empty" }                                                     // solo SUPERADMIN: la API siempre lo incluye; se muestra su fila protegida
  | { kind: "error"; error: "network" | "server" | "invalidResponse" | "forbidden" };
```

- Con la lista válida, "vacío" real (cero cuentas) no ocurre (el SUPERADMIN figura siempre); `empty` cubre el arreglo vacío anómalo con el texto "No hay cuentas para mostrar" y "Actualizar".
- `forbidden` (403 de la lista) = pantalla sin datos "No tenés permiso para ver esta sección"; la sesión no se cierra.
- Una consulta vigente a la vez (`requestId` mayor aborta la anterior). Se aplica solo si `requestId` es el último y `epoch` no cambió desde el inicio.
- Refresco con lista ya cargada (`Actualizar` o reconsulta posterior a una mutación): la lista previa se mantiene visible; un fallo → `staleNotice: "refreshFailed"` ("No se pudo actualizar la lista. Reintentar") sin tocar el estado de ninguna operación.
- 401 → 001 (cierre único). Respuesta de otra identidad → descartada.

## 4. Panel de cuenta y detalle

```ts
type PanelState =
  | { kind: "none" }
  | { kind: "create" }
  | { kind: "account"; username: string; detail: DetailLoad };   // solo si accountAccess === "manageable"

type DetailLoad =
  | { kind: "loading"; requestId: number }
  | { kind: "ready" }                                                // la cuenta confirmada está en el baseline
  | { kind: "error"; error: "network" | "server" | "invalidResponse" };   // aviso no bloqueante; baseline = lista
```

- Abrir el panel muestra de inmediato la cuenta de la lista (baseline) y lanza `GET {username}`. La respuesta válida reemplaza el baseline y alimenta la lista (`upsert`).
- 404 → "Esa cuenta ya no existe": se cierra el panel y se reconsulta la lista. 403 → aviso de permiso (R3).
- Las acciones (editar, restablecer, eliminar) usan el baseline vigente; un detalle fallido no las bloquea (el servidor es la autoridad). Solo hay **un** panel de cuenta abierto; cambiar de cuenta con un borrador sucio descarta el borrador (sin advertencia: igual que A-3 de 005; **no aprobado** como requisito nuevo, queda como comportamiento por defecto).

## 5. Estado de operación (uno por operación)

```ts
type OperationState =
  | { kind: "idle" }
  | { kind: "submitting"; op: OpIdentity }
  | { kind: "success" }
  | { kind: "fieldError"; field: string; code: string }               // etiqueta de campo del formulario; texto fijo propio
  | { kind: "error"; error: "forbidden" | "protected" | "notFound" | "conflict" | "client" | "server" | "network" }
  | { kind: "uncertain"; cause: "network" | "server" | "invalidBody"; attempt: AttemptSnapshot | null };

type OpsByAccount = Record<string /* username */, { edit: OperationState; reset: OperationState; delete: OperationState }>;
type Ops = { create: OperationState; byAccount: OpsByAccount; verify: VerifyState };
```

`AttemptSnapshot` guarda **lo intentado sin secretos** para comprobar (crear: `{ username, listedBefore: boolean }`; editar: `{ email?: string; isActive?: boolean }`; eliminar: `{ username }`); **nunca** una contraseña. El restablecimiento guarda `attempt: null`.

Transiciones (comunes):

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> submitting: enviar (válido en cliente y sin otra mutación sobre la misma cuenta)
  submitting --> success: 2xx con cuerpo válido de la misma cuenta
  submitting --> fieldError: 409 / 422 de campo
  submitting --> error: 403 / 404 / otros 4xx
  submitting --> uncertain: red / 5xx / 2xx de cuerpo inválido
  submitting --> idle: aborted o identidad/opId obsoleto (se descarta)
  success --> idle: el usuario edita o cierra
  fieldError --> idle: edita el campo
  error --> idle: edita o cierra
  uncertain --> idle: edita, comprueba (excepto contraseña) o reintenta manualmente
```

- `submitting` deshabilita el envío por clic y Enter (una solicitud por operación) y bloquea otra mutación sobre la **misma cuenta**; los demás formularios y cuentas siguen operables (FR-027).
- Sin reintento automático en ninguna transición. `uncertain` nunca muestra éxito ni afirma que no ocurrió.
- 401 vigente no es un estado: 001 cierra la sesión y la pantalla se desmonta.

```ts
type VerifyState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "result"; for: "create" | "edit" | "delete" | "createUsername"; outcome: "exists" | "absent" | "applied" | "notApplied" | "failed" };
```

`verify` es una lectura manual (`GET {username}`) con identidad y `requestId`; su resultado **no** reemplaza el estado `uncertain` (es información adicional) y se descarta si la identidad cambió. Una lectura nunca modifica un borrador.

## 6. Formularios (separados del dato confirmado)

```ts
type CreateDraft = { username: string; email: string; password: string; confirm: string; visible: { password: boolean; confirm: boolean } };
type EditDraft   = { email: string | null /* null = pristino */; isActive: boolean | null /* null = pristino */ };
type ResetDraft  = { password: string; confirm: string; visible: { password: boolean; confirm: boolean } };

type CreateBody = { username: string; password: string; email?: string };          // sin rol, sin confirm, sin null ni ""
type PatchEditBody = { email?: string; is_active?: boolean };                       // solo campos modificados; sin password
type PatchResetBody = { password: string };                                          // únicamente password
```

Reglas de construcción (funciones puras en `account-rules.ts`; la política de email y las reglas de contraseña son las de 005):

| Función | Entrada → salida |
|---|---|
| `validateUsername(raw)` | 3..100 puntos de código → sin `/ ? # %` → no `me` (recortado, minúsculas, solo para comparar). No transforma ni recorta |
| `buildCreateBody(draft)` | `email` solo si, recortado, no está vacío y es válido; `password` tal cual |
| `buildPatch(account, draft)` | `email` si `trim(draft.email) !== (account.email ?? "")` y válido (no vacío si la cuenta tenía email); `is_active` si `draft.isActive !== null && draft.isActive !== account.isActive` (incluido `false`); `{}` ⇒ "Sin cambios" |
| `buildReset(draft)` | `{ password }` tras validar longitud (8..128 puntos de código) y confirmación; sin recortar |
| `accountPath(username)` | `/api/admin/admins/` + `encodeURIComponent(username)`; solo para `manageable` |

Invariantes verificables por prueba: ningún cuerpo contiene `null`, `""`, `role`, `rol`, `username` (en `PATCH`), `confirm` ni contraseña actual; `buildReset` nunca incluye otro campo; `is_active: false` se conserva.

## 7. Validación de respuestas de éxito

| Operación | Éxito solo si… | Si no |
|---|---|---|
| `GET` lista | arreglo de `AdminAccount` válidos, sin `username` repetido | `invalidResponse` |
| `GET {username}` | `AdminAccount` válido con `username` igual al solicitado | `invalidResponse` (aviso; baseline de lista) |
| `POST` | `AdminAccount` válido con `rol === "Admin"` y `username` igual al enviado | `uncertain` (`invalidBody`) |
| `PATCH` (editar/restablecer) | `AdminAccount` válido con `adminId` y `username` de la cuenta objetivo | `uncertain` (`invalidBody`) |
| `DELETE` | objeto con `deleted` texto igual al `username` | `uncertain` (`invalidBody`) |

## 8. Orden de respuestas (`listEpoch`)

1. Una mutación confirmada aplica localmente la respuesta (`upsert`/`remove`), incrementa `epoch` y lanza una reconsulta de lista.
2. Una lista iniciada antes de ese incremento se descarta aunque llegue después (por `requestId` y `epoch`).
3. La reconsulta lanzada después sí se aplica. Si falla: `staleNotice`, sin degradar el resultado de la mutación.
4. Las respuestas de detalle se aplican solo si el panel sigue abierto para el mismo `username` y el `requestId` es el último.

## 9. Matriz de limpieza

| Evento | Contraseñas (crear/restablecer) | Borradores | Resultados y mensajes | Lista/detalle |
|---|---|---|---|---|
| Éxito de creación | se vacían y se ocultan | se descartan | "Administrador creado" | `upsert` + reconsulta |
| Éxito de restablecimiento | se vacían y se ocultan; el diálogo se cierra | — | "Contraseña restablecida" (sin contraseña) | reconsulta |
| Éxito de edición / eliminación | — | edición pasa a pristina / se descarta | "Cambios guardados" / "Administrador eliminado" | `upsert`/`remove` + reconsulta |
| Cerrar el formulario o diálogo | se vacían | se descartan | se descartan | se conservan |
| Resultado incierto con diálogo abierto | **se mantienen solo en memoria del componente** para reenvío manual | se mantienen | texto de incertidumbre | sin cambios |
| Abandonar la pantalla | se vacían | se descartan | se descartan | se descartan (se reconsulta al abrir) |
| Logout, expiración, 401, cambio de administrador (`key`) | se vacían | se descartan | se descartan; respuestas tardías descartadas | se descartan |
| Respuesta tardía de otra sesión | no aplica | no aplica | no muestra nada | no se modifica |
| Mutación en vuelo al abandonar (sesión vigente) | — | — | sin mensajes | no hay estado que actualizar; se reconsulta al abrir |

Prohibido en todos los casos: `localStorage`, `sessionStorage`, IndexedDB, cookies, URL, `history`, `console`, mensajes de error o notificaciones con la contraseña; el estado compartido de 001 nunca recibe contraseñas ni la lista de cuentas.
