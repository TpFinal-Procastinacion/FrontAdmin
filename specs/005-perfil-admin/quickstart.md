# Quickstart: 005-perfil-admin

Guía de verificación para cuando 001 esté implementado y se incorporen los cambios compartidos SP-1 a SP-7 (incluido SP-6, cierre local con aviso). Hoy `FrontAdmin/` no tiene `package.json` ni código de la SPA: los comandos son los que entregue 001 (se asume `npm`,
Vite y Vitest según su plan); no se ejecutaron en este paso.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-14) |
|---|---|---|
| 001 implementado con SP-1 a SP-7 y G-TEST resuelto | todo | pendiente |
| Decisiones de clarify (Q-1 = B, Q-2, DP-1 a DP-4, A-3) | formularios | **cerradas** (2026-10-14) |
| APIAdmin (FastApi) con PostgreSQL de **pruebas** | pruebas reales | por preparar |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi, verificado **también para `PATCH`** contra la instancia real (P1) | navegador real | no configurado |
| Cuenta `SUPERADMIN` de pruebas y credenciales tomadas de variables de entorno locales (p. ej. `E2E_SUPERADMIN_USER`, `E2E_SUPERADMIN_PASSWORD`); **nunca** en el repositorio ni en estos documentos | arnés de integración | por crear |
| Bandera explícita `E2E_ALLOW_MUTATIONS=1` y URL de pruebas | permitir pruebas que modifican datos | por definir |

## Seguridad de las pruebas reales

- Las pruebas de integración **solo** corren con la bandera explícita y contra la URL de pruebas configurada; sin ellas se omiten.
- Cada corrida genera un `runId` y crea cuentas `Admin` descartables **identificadas por esa corrida** (nombre con prefijo fijo y `runId`) mediante el arnés (llamadas directas a la API con la cuenta `SUPERADMIN` de pruebas, no desde la UI). El arnés **registra** las cuentas que crea.
- La limpieza elimina **únicamente** las cuentas registradas por esa corrida (y verifica rol `Admin` y prefijo antes de borrar): **nunca** cuentas preexistentes ni el `SUPERADMIN`. Si el registro está vacío no borra nada.
- Los cambios de contraseña se hacen solo con esas cuentas. Las contraseñas se generan en tiempo de ejecución; no se incluyen credenciales en documentos, logs, reportes ni resultados de pruebas (reporteros con redacción).

## Escenarios

### A. Con API simulada (MSW; sin backend)

1. **Perfil** (spec US1): correcto; `email: null` → "Sin email registrado"; solo se muestran usuario, email y rol (ni `admin_id`, `created_by`, `created_at`, `is_active`, hashes ni tokens); usuario y rol sin control de edición; red/5xx → error con "Reintentar" y sin formularios; 401/404/rol desconocido/`is_active: false` → reglas de 001.
2. **Email** (US2): valor inicial y "sin cambios"; edición → "Hay cambios sin guardar"; éxito solo tras 200 válido y perfil compartido actualizado; sin éxito anticipado; doble envío (clic y Enter) = una solicitud; **vacío o solo espacios → "Ingresá tu email" sin solicitud (no se puede quitar, ni siquiera con email guardado)**;
   recorte de extremos (`"  Ana.Perez@Mail.com "` envía `"Ana.Perez@Mail.com"`, sin cambiar mayúsculas ni espacios internos); formato básico (`ana`, `ana@`, `@mail.com`, `ana@mail`, `ana@@mail.com`, `a na@mail.com` → "Ingresá un email válido"; `ana@estudio.com.ar` aceptado); >255 tras el recorte → error sin solicitud;
   409 → "Ese email ya está en uso"; 422 lista y 400 → mensajes fijos; el cuerpo contiene solo `email` y nunca `null` ni `""`; red/5xx/200 inválido → no confirmado + "Verificar", que solo reconsulta `/me` (cero `PATCH` adicionales) y **no cambia el texto del borrador**.
3. **Contraseña** (US3): campos ocultos y mostrar/ocultar anunciado; confirmación distinta; nueva <8, >128 (por puntos de código, incluye emoji) o igual a la actual → error de campo sin solicitud; actual solo no vacía; ninguna contraseña se recorta o transforma; cuerpo solo `current_password` y `new_password`; 403 → error en "contraseña actual" **sin** cierre de sesión, sin "falta de permiso" y sin
   manejo global; 422 texto y lista → mensajes fijos **sin** `msg` ni `input`; doble envío = una solicitud; red y 5xx con mensajes distintos, sin éxito, sin cierre y sin reintento automático (el texto explica la situación y las opciones; sin "Verificar" ni envío de credenciales); 200 con cuerpo inválido → no confirmado;
   401 → cierre único por 001; **éxito → campos vaciados, cierre local de la pestaña y login con "Cambiaste tu contraseña. Ingresá nuevamente"** (credencial y datos del administrador eliminados del almacenamiento de la pestaña; ningún texto habla de revocación); éxito con la pantalla ya abandonada y sesión vigente → también cierre local.
4. **Concurrencia** (US4): error de un formulario no cambia el otro; consulta que solapa un `PATCH` de email no sobrescribe el resultado confirmado (época); fallo del refresco tras un éxito no altera el mensaje de éxito; borrador sucio no se pisa con un refresco;
   20 operaciones intercaladas con logout/login → ninguna respuesta tardía modifica el perfil, los mensajes ni los borradores; cambio de `adminId` desmonta formularios; salir con un `PATCH` de email en vuelo actualiza el perfil compartido sin mensajes.
5. **Secretos**: espías sobre `console`, `localStorage`/`sessionStorage`/IndexedDB, `history`/`location`: ninguna contraseña (ni el `input` de un 422 simulado) aparece en ningún escenario, incluidos errores, desmontajes y el cierre local; `ApiError` no contiene el cuerpo; `onSubmit` siempre con `preventDefault`.
6. **Textos y alcance**: búsqueda automatizada de términos internos (APIAdmin, bcrypt, endpoint, Postgres) y de texto del servidor; ninguna advertencia al abandonar con un email sin guardar (A-3).

### B. Contra APIAdmin real (marcadas como integración; no corren sin entorno ni bandera)

1. Desde `http://localhost:5173`, abrir "Mi perfil" con una cuenta descartable: `GET /me` y los dos `PATCH` resuelven sin error de CORS (P1, **incluido el preflight de `PATCH`** contra la instancia real).
2. **Email**: éxito (200 con perfil completo); duplicado con otra cuenta descartable → 409; valor de 256 caracteres → 422 lista (el panel ni siquiera lo envía; se prueba con una llamada directa del arnés); verificar que el perfil devuelto coincide con `GET /me` y que **el panel no envía `null` ni `""`**.
3. **Contraseña**: éxito; actual incorrecta → 403 (la sesión sigue válida); nueva <8 → 422 lista (**registrar** si `detail` incluye `input` sin imprimirlo: evidencia de PE-1, que **bloquea producción**); nueva igual a la actual → 422 texto.
4. **Token tras el cambio** (PE-2): comprobar que el token anterior sigue siendo aceptado después de un cambio exitoso (misma pestaña y una segunda sesión de la misma cuenta). Es evidencia de la limitación; el cierre local de la pestaña actual no la corrige.
5. **Límite de bcrypt en bytes** (PE-4): con cuentas descartables, contraseñas de 72, 73 y 128 bytes UTF-8 (ASCII y multibyte) en el alta de la cuenta del arnés y en el cambio: registrar si el servidor las acepta, las rechaza o las trunca en silencio (por ejemplo, si una contraseña distinta a partir del byte 73 también inicia sesión). Solo documenta; no se agrega regla al panel.
6. **Cuenta eliminada o inactiva** (cuentas descartables): `GET /me` 404 / `is_active: false` → rechazo de 001; `PATCH` de cuenta eliminada → 400.
7. **Resultado incierto**: forzar corte de red después de enviar (herramienta del navegador o proxy de pruebas) y comprobar que el panel declara "no confirmado" sin éxito ni cierre; en el email, que "Verificar" distingue si el cambio se aplicó.

### C. Manual de accesibilidad y diseño

Teclado completo (orden, foco, Enter envía una vez), lector de pantalla (errores asociados, regiones de estado, botones mostrar/ocultar con estado), 320 / 768 / 1280 px sin desplazamiento horizontal de la página, textos sin nombres internos.

## Qué no es evidencia

Una prueba con mocks de los códigos 403/409/422, del CORS de `PATCH` o del comportamiento del token; el éxito de un cambio de contraseña como prueba de revocación; cambios locales de P1 sin ejecución; o credenciales de cuentas reales.
