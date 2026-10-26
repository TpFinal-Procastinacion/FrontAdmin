# Contrato consumidor: perfil propio

**Feature**: `005-perfil-admin`. **Fecha de revisión**: 2026-10-14. **Estado**: implementación de cliente verificada con mocks el 2026-10-25; evidencia real pendiente hasta después de 006.

Fija el consumo de las tres operaciones, las validaciones del cliente y los errores. No modifica APIAdmin, ETL, spec ni contrato compartido.

## Fuentes y autoridad

- Spec `../spec.md` (FR-001 a FR-034). Contrato compartido `../../../docs/contrato-apiadmin.md` (§3, §10, §13 P6/D5, §15). `../../../docs/openapi-apiadmin.json`.
- Código de referencia (`APIAdmin/FastApi/service/app/`): `routers/admin_router.py`, `repositories/admin_repository.py`, `core/security.py`, `services/auth_service.py`, `main.py`; esquema `admin_users` en `ETL_Admin/Analitycs/tablaGeneralAdmin.sql`. `APIAdmin/Api` no es referencia.
- Ante discrepancia entre código y contrato prevalece el código observado, y se registra. Nada se da por resuelto sin evidencia real (quickstart B).

## Reglas comunes

- Todas son protegidas (Bearer) mediante el cliente de 001; la cuenta sale del token: **no se envía `username` ni `admin_id`**.
- La respuesta entra como `unknown` y se valida antes de usarse. Los errores se normalizan en el cliente descartando `input`, `msg`, `ctx` y el cuerpo crudo (DEP-4).
- Ningún `PATCH` se reintenta automáticamente ni se cancela por desmontar la pantalla; el `aborted` por fin de sesión se ignora y no prueba que el cambio no ocurrió.
- 401 vigente y vencimiento → 001 (cierre único). Red nunca cierra la sesión.

## `GET /api/admin/admins/me`

| Aspecto | Contrato |
|---|---|
| Éxito | 200 `AdminResponse`: `admin_id` (int), `username` (string), `email` (string \| null), `rol` (`"SUPERADMIN"` \| `"Admin"`), `is_active` (bool), `created_by` (int \| null), `created_at` (int, epoch ms) |
| Validación del cliente | `rol` exacto; `username` texto; `email` texto o `null`; `is_active` booleano; `admin_id` entero; incumplimiento → `invalidResponse` (no se exige `created_at`: no se muestra) |
| Se muestra (DP-4) | Usuario, Email (editable), Rol (rótulo del layout de 001); solo el email es editable |
| No se muestra | `admin_id`, `created_by`, `created_at`, `is_active`, hashes, tokens ni otros datos internos |
| Errores | 401 → 001; 404 → rechazo de 001 (FR-012); rol desconocido / `is_active: false` → rechazo de 001 (FR-011/FR-013); red/5xx → error con "Reintentar" |

## `PATCH /api/admin/admins/me`

| Aspecto | Contrato |
|---|---|
| Cuerpo | `{ "email": string }` con el valor **recortado**, no vacío, con formato básico válido y ≤ 255 caracteres; **nunca `null` ni `""`**; sin otros campos. (El contrato del backend admite `string \| null`; el panel es más estricto: Q-2) |
| Éxito | 200 `AdminResponse` completo y actualizado; se valida igual que `GET /me` y que `adminId`/`username` coincidan con la sesión |
| Validación del cliente (Q-2) | `trim` (solo extremos; no toca internos ni mayúsculas) → no vacío ("Ingresá tu email") → formato básico (sin espacios/control, una `@`, local y dominio no vacíos, dominio con punto interior; sin restricción de proveedores) ("Ingresá un email válido") → ≤ 255 caracteres. Sin verificación por correo |
| Compatibilidad con el backend | Todo valor que el panel envía es un string ≤ 255 que el backend acepta. Diferencias: el backend acepta `null`, `""`, valores sin formato y con espacios (el panel los rechaza o recorta); su unicidad distingue mayúsculas y el panel no las normaliza; un email guardado sin formato se muestra tal cual |
| 409 | `"El email ya esta en uso"` (unicidad exacta) → campo: "Ese email ya está en uso" |
| 422 | lista (excede 255) → campo: "El email no puede superar los 255 caracteres"; texto ("No se envio ningun campo…") no alcanzable desde la UI |
| 400 | cuenta no está en BD → "Tu cuenta no se puede modificar desde el panel" |
| Otros 4xx (incl. 403/404 no documentados) | "No se pudo guardar el email"; 403 sin efectos globales ni cierre de sesión |
| Red / 5xx / 200 de cuerpo inválido | `uncertain`: "No pudimos confirmar si tu email se actualizó…" + "Verificar" (`GET /me`; no repite el `PATCH` ni toca el borrador) |
| Tras el éxito | `applyProfile` (perfil compartido de 001); no se requiere nueva consulta |

## `PATCH /api/admin/admins/me/password`

| Aspecto | Contrato |
|---|---|
| Cuerpo | `{ "current_password": string (1..128), "new_password": string (8..128) }` únicamente; **la confirmación no se envía** |
| Éxito | 200 `{"updated": "<username>"}`; sin perfil ni token nuevo; se valida que exista `updated` texto, y si no → `uncertain` (`invalidBody`). Con un 200 válido: **cierre local** (Q-1 = B) |
| Validación del cliente | confirmación = nueva; nueva 8..128 caracteres (puntos de código), distinta de la actual; actual no vacía (sin reglas de creación ni límites que impidan verificar una credencial existente). **Ninguna contraseña se recorta, trunca ni transforma** |
| 403 | `"La contrasena actual es incorrecta"` (también cuenta inactiva) → campo "contraseña actual": "La contraseña actual es incorrecta". **Excepción documentada del 403**: sin cierre de sesión, sin "falta de permiso", sin manejo global (`forbidden: "caller"`) |
| 422 | texto "distinta de la actual" → campo nueva; lista por longitud → campo por `loc`; mensajes fijos (data-model §7). **El `detail` de la lista incluye `input` con la contraseña enviada**: se descarta siempre |
| 400 | cuenta no está en BD (admin de `.env`, solo desarrollo/QA) → "Tu cuenta no permite cambiar la contraseña desde el panel" |
| Red / 5xx | `uncertain`, textos distintos de conexión y de servidor; sin éxito, sin cierre de sesión y sin reintento automático; el texto explica la situación y las opciones disponibles; sin verificación automática ni "Verificar" |
| Token tras el éxito | **no se revoca ni renueva**; sigue válido hasta `exp` aquí y en otras pestañas/dispositivos (verificado por lectura). **Cierre local acordado (Q-1 = B)**: limpia la sesión y los datos de la pestaña actual y lleva al login con "Cambiaste tu contraseña. Ingresá nuevamente"; **no es una revocación del servidor** ni se presenta como tal |
| Límite de bcrypt | 72 **bytes** UTF-8 (no caracteres) según `bcrypt==4.2.0` (no verificado en ejecución; PE-4). El panel no trunca ni agrega reglas; se verifica en bytes en la integración real |

## Condiciones de uso e integración

- **Antes de implementar**: DEP-1 a DEP-6 de la spec resueltos en 001 (ver `shared-changes.md`; ruta `/perfil` confirmada, pendiente de aplicar en los documentos de 001).
- **Integración real**: requiere P1 verificado **también para `PATCH`** contra la instancia real, habilitación explícita y cuentas descartables identificadas por corrida (nunca cuentas preexistentes ni el SUPERADMIN); credenciales solo en variables de entorno, nunca en documentos, logs ni resultados.
- **Qué no es evidencia**: pruebas con mocks de los códigos 403/409/422, el comportamiento del token, el límite de bytes de bcrypt o el CORS de `PATCH`.

## Diferencias detectadas entre contrato y código

| Diferencia | Tratamiento |
|---|---|
| 422 de contraseña devuelve `input` | Descartado en el cliente; PE-1 (corrección de backend; **bloquea producción**) |
| `PATCH /me` acepta `null`, `""` y valores sin formato | El panel exige email recortado, no vacío y con formato básico; nunca `null` ni `""` (Q-2) |
| Token sin revocación tras cambiar contraseña | Cierre local acordado (Q-1 = B); PE-2 |
| Cuenta inactiva: puede editar email; 403 ambiguo | 001 la rechaza al consultar `/me`; PE-3 |
| `GET /me` y `PATCH` de cuenta eliminada con token vigente | 404 (rechazo 001) / 400 (cuenta no editable) |
| 001 no define la ruta de "Mi perfil" ni la operación de actualizar el perfil | `shared-changes.md` |
