# Contrato de integración: gestión de administradores

**Feature**: `006-gestion-admins`. Referencias: `docs/contrato-apiadmin.md` §3.2, §4, §10; `docs/openapi-apiadmin.json` (`CreateAdminRequest`, `UpdateAdminRequest`, `AdminResponse`). Verificado **por lectura** de `APIAdmin/FastApi/service/app/routers/admin_router.py`, `repositories/admin_repository.py`, `core/security.py`, `services/auth_service.py`, `main.py` y `config.py`; **no ejecutado** contra una instancia real.
Todas las rutas requieren `Authorization` (token de sesión); el cliente de 001 también envía `X-Client-Timezone`. Base: `/api/admin/admins`. Este documento no modifica APIAdmin.

## Tipos

```ts
// AdminResponse (recibido). El panel solo conserva los campos de AdminAccount (data-model §1).
type AdminResponse = { admin_id: number; username: string; email: string | null; rol: "SUPERADMIN" | "Admin";
                       is_active: boolean; created_by: number | null; created_at: number /* epoch ms */ };
type CreateAdminRequest = { username: string /* 3..100 */; email?: string /* ≤255 */; password: string /* 8..128 */ };   // sin rol
type UpdateAdminRequest = { email?: string /* ≤255 */; password?: string /* 8..128 */; is_active?: boolean };          // sin rol ni username
```

## Operaciones

| Operación | Método y ruta | Cuerpo que envía el panel | Éxito | Observaciones verificadas |
|---|---|---|---|---|
| Listar (GA1) | `GET /` | — | 200 `AdminResponse[]` | `ORDER BY admin_id`; incluye al SUPERADMIN; **sin paginación, filtros ni búsqueda** |
| Detalle (GA2) | `GET /{username}` | — | 200 `AdminResponse` | 404 `"Admin no encontrado"`. Única lectura puntual |
| Crear (GA3) | `POST /` | `{ username, password }` + `email` solo si se completó | 201 `AdminResponse` | El servidor inserta **siempre** rol `Admin` (`created_by` = SUPERADMIN); no existe campo de rol; hash bcrypt generado en el servidor |
| Editar (GA4) | `PATCH /{username}` | `{ email }`, `{ is_active }` o ambos; solo lo modificado | 200 `AdminResponse` | Solo se aplican campos presentes; `is_active: false` es válido |
| Restablecer contraseña (GA6) | `PATCH /{username}` | `{ password }` **únicamente** | 200 `AdminResponse` | No hay contraseña actual; no cambia el token existente (PE-2) |
| Eliminar (GA5) | `DELETE /{username}` | — | 200 `{ "deleted": "<username>" }` | Borrado físico; `created_by` de las cuentas hijas pasa a `NULL` |

El panel nunca envía rol, `username` en `PATCH`, `null`, `""`, confirmación de contraseña ni contraseña actual. Ante `POST`/`PATCH` el cuerpo es `application/json`.

## Orden de evaluación del backend (por lectura del código y el funcionamiento de FastAPI; no ejecutado)

`POST` y `PATCH`: 401 del token → **422 de validación del cuerpo (antes del handler)** → 403 (no SUPERADMIN activo) → 404 (`PATCH`) → **403** "El SUPERADMIN no se puede editar ni eliminar desde la API" si el objetivo es el SUPERADMIN → 422 texto "No se envio ningun campo para actualizar" (sin campos) → actualización → 409 "El email ya esta en uso" (`PATCH`) / 409 "El username o email ya existe" (`POST`). `GET` y `DELETE`: 401 → 403 → 404 (y 403 por objetivo SUPERADMIN en `DELETE`).
Consecuencia para las pruebas y la aceptación: **no** se exige 403 a toda solicitud sin permisos (un cuerpo inválido puede dar 422 antes); se exige que **no se entregue información restringida ni se ejecute una mutación** (SC-013).

## Errores y tratamiento en el panel

`—` = no aplica. Todos los textos son propios (nada del servidor se muestra). 401 → 001 (cierre único; no se muestra como error de la operación).

| Código | Lista | Detalle | Crear | Editar | Restablecer | Eliminar |
|---|---|---|---|---|---|---|
| 401 | 001 | 001 | 001 | 001 | 001 | 001 |
| 403 | sin datos: "No tenés permiso para ver esta sección" | aviso de permiso | "No tenés permiso para crear cuentas" | objetivo SUPERADMIN: "Esta cuenta está protegida y no se puede modificar"; si no: "No tenés permiso para realizar esta acción" | ídem editar | objetivo SUPERADMIN: "…no se puede eliminar"; si no: permiso |
| 404 | — | "Esa cuenta ya no existe" (cerrar panel + reconsultar lista) | — (en "Comprobar usuario": "No existe una cuenta con ese usuario") | "Esa cuenta ya no existe" (descartar borrador + reconsultar) | ídem | ídem |
| 409 | — | — | "El usuario o el email pueden estar en uso" + "Comprobar usuario" (PG-2) | "Ese email ya está en uso" (campo email) | — | — |
| 422 lista | — | — | mensaje por `field`+`code` (usuario/email/contraseña) | "No se pudieron guardar los cambios" (campo email si `field=email`) | "No se pudo restablecer la contraseña" | — |
| 422 texto | — | — | "No se pudo crear la cuenta" | "No se pudieron guardar los cambios" | "No se pudo restablecer la contraseña" | — |
| otros 4xx | — | aviso genérico | "No se pudo crear la cuenta" | "No se pudieron guardar los cambios" | "No se pudo restablecer la contraseña" | "No se pudo eliminar la cuenta" |
| 5xx | error + "Reintentar" | aviso + "Reintentar" | **incierto** | **incierto** | **incierto** (sin "Comprobar") | **incierto** |
| red | error + "Reintentar" | aviso + "Reintentar" | incierto | incierto | incierto | incierto |
| 2xx con cuerpo inválido | `invalidResponse` | `invalidResponse` | incierto | incierto | incierto | incierto |

`field`/`code` de 422 de lista: `username` → `string_too_short|string_too_long` = longitud, `value_error` = reservado; `email` → `string_too_long`; `password` → `string_too_short|string_too_long`. Cualquier otro → mensaje genérico de la operación.
**Los `detail` 422 contienen `input` con la contraseña enviada (PE-1)**: el cliente los descarta al parsear (DG-2/FR-025); descartarlos en la interfaz **no corrige la exposición en la respuesta del backend**, que bloquea producción.

## Efectos sobre sesiones (por lectura)

El token es un HMAC sin estado (`username`, `exp`); `require_admin_session` no consulta la base. **Desactivar, eliminar o restablecer la contraseña no revoca los tokens existentes** (PE-2): la persona afectada conserva su acceso a las analíticas hasta `exp`. Sí cambian de inmediato: el login nuevo (falla para inactiva o inexistente), `GET /me` (404 si eliminada; `is_active: false` si desactivada) y la gestión (403 para quien no sea SUPERADMIN activo). El panel advierte esto **antes** de cada operación y **no** afirma revocación ni corte inmediato.

## Diferencias entre contrato, código y spec

| Diferencia | Tratamiento |
|---|---|
| `{"email": null}` en `PATCH` **borra** el email; `{"is_active": null}` produciría 500 (PG-3) | el panel nunca envía `null` |
| Sin formato de `username` ni de email, sin recorte (PG-1) | validación propia del panel (DP-3 aprobada); no corrige el backend |
| 409 de creación sin indicar el campo (PG-2) | texto "usuario o email"; "Comprobar usuario" no prueba el email |
| Carrera de eliminación en `PATCH` → resultado vacío → 500 (PG-3) | 5xx = incierto; "Comprobar" |
| `GET /me` es el perfil propio y `/{username}` no lo reemplaza | `username = "me"` no es direccionable (PT-1) |
| Límite bcrypt de 72 bytes vs 128 caracteres (PE-4) | sin truncar; verificación real en bytes |
