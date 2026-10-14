# Quickstart: 006-gestion-admins

Guía de verificación para cuando 001 (con sus cambios) y los módulos compartidos de 005 estén implementados. Hoy `FrontAdmin/` no tiene `package.json` ni código de la SPA: los comandos son los que entregue 001 (se asume `npm`, Vite y Vitest según su plan); **no se ejecutó nada** en este paso.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-14) |
|---|---|---|
| 001 implementado y G-TEST resuelto | todo | pendiente |
| 005: SP-3, SP-4, SP-5, SP-7, `operation.ts`, `email-policy.ts`, `password-rules.ts` | cliente, errores, formularios | pendiente (diseñados) |
| DG-1, DG-3, DG-6, DG-7 aplicados (`contracts/shared-changes.md`) | `POST`/`DELETE`, menú, lint, módulos comunes | pendiente |
| Auditoría inicial de 006 (qué existe realmente del cliente, errores, `PasswordField`, módulos de 005, router y menú) registrada aquí | no asumir lo diseñado | por hacer |
| Decisiones de clarify (Q-1, DP-3 acotada, email/`PATCH`, 409, avisos, permisos, dependencias, integración) | formularios | **cerradas** (2026-10-14) |
| APIAdmin (FastApi) con PostgreSQL de **pruebas** | pruebas reales | por preparar |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi, verificado para `GET`, `POST`, `PATCH` y `DELETE` contra la instancia real (P1) | navegador real | no configurado |
| Cuenta `SUPERADMIN` de pruebas con credenciales en variables de entorno locales (p. ej. `E2E_SUPERADMIN_USER`, `E2E_SUPERADMIN_PASSWORD`); **nunca** en el repositorio ni en estos documentos | arnés | por crear |
| Bandera `E2E_ALLOW_MUTATIONS=1` y URL de pruebas (`E2E_API_URL`) | permitir pruebas que modifican datos | por definir |

## Seguridad de las pruebas reales

- Solo corren con la bandera explícita y contra la URL de pruebas; sin ellas se omiten (no fallan).
- Cada corrida genera un `runId` y crea cuentas `Admin` descartables **identificadas por esa corrida** (prefijo fijo + `runId`) mediante el arnés (llamadas directas a la API con el SUPERADMIN de pruebas, no desde la UI). El arnés **registra** cada cuenta que crea.
- La limpieza elimina **únicamente** las cuentas registradas por la corrida, verificando antes rol `Admin` y prefijo: **nunca** preexistentes ni el SUPERADMIN; con el registro vacío no borra nada. Una prueba de la propia limpieza comprueba que se niega a borrar un `username` no registrado o con rol `SUPERADMIN`.
- Las contraseñas se generan en tiempo de ejecución; no se incluyen credenciales en documentos, logs, reportes ni resultados (reporteros con redacción). Los resultados nunca imprimen el `input` de un 422.
- Las comprobaciones de login con credenciales de cuentas descartables son **del arnés de pruebas** (para medir PE-2/PE-4); el panel **no** las ofrece ni las usa para verificar (decisión Q-1).

## Escenarios

### A. Con API simulada (MSW; sin backend)

1. **Acceso (US1)**: SUPERADMIN ve la lista; `Admin` por URL directa ve `/acceso-denegado` y el contador de solicitudes de gestión del servidor simulado es **0**; menú "Administradores" visible solo para SUPERADMIN; sin sesión → login. 403 simulado de lista → "sin permiso" sin datos y sesión intacta.
2. **Lista y detalle (US1/US2)**: carga, error de red y de servidor (textos distintos) con "Reintentar", respuesta inválida (rol desconocido, `is_active` no booleano, `username` repetido) sin datos parciales; `created_by`/`created_at`/`admin_id`/hashes nunca en el DOM; SUPERADMIN como "Cuenta protegida" sin acciones; cuenta con `/`, `?`, `#`, `%` o exactamente `me` → no gestionable, **sin ninguna solicitud** con su `username`, y el resto de la lista intacto; detalle 404 → "Esa cuenta ya no existe" y reconsulta; "Actualizar" con fallo conserva la lista con aviso.
3. **Crear (US3)**: validación de usuario (2/3/100/101 puntos de código; `/ ? # %`; `" me "`, `"ME "`), contraseña (7/8/128/129, emoji), confirmación, email opcional y con política de 005; cuerpo exacto `{username,password[,email]}` sin `role`, sin `null` ni `""`; mayúsculas del usuario preservadas; 201 válido → "Administrador creado", contraseñas vaciadas, reconsulta; 201 con rol `SUPERADMIN` o `username` distinto → incierto; 409 → "usuario o email pueden estar en uso" + "Comprobar usuario" (200 → "ya existe"; 404 → "no existe" **sin** afirmar email libre; **cero** `POST` adicionales); 422 por campo sin `input`/`msg`; doble envío (clic y Enter) = una solicitud.
4. **Editar y desactivar (US4)**: `buildPatch`: solo campos modificados; `is_active:false` se envía; reactivar `true`; email no se puede vaciar ni enviar `null`/`""`; sin cambios → botón deshabilitado; aviso de desactivación visible **antes** de guardar y sin lenguaje de revocación; 409 email; 404 → descarta borrador; 403 por objetivo SUPERADMIN → "protegida"; 403 con objetivo `Admin` → "sin permiso" sin cierre de sesión; refresco no pisa un borrador sucio; **ningún cuerpo contiene `password`**.
5. **Restablecer contraseña (US8)**: acción separada; solo para `manageable`; no existe para SUPERADMIN ni no gestionables; confirmación distinta, <8, >128 → error local sin solicitud; cuerpo **solo** `{password}`; advertencia de sesiones visible antes del botón; éxito → "Contraseña restablecida", sin contraseña en pantalla, campos vaciados, diálogo cerrado; red/5xx/200 inválido → incierto **sin** "Comprobar", sin reintento, sin solicitudes de login; reenvío manual = solicitud nueva; contraseña no en `console`, almacenamientos, `history`, DOM de mensajes.
6. **Eliminar (US5)**: el diálogo identifica la cuenta, dice "definitiva" y advierte sobre sesiones; foco inicial en "Cancelar"; Escape/Cancelar → **cero** `DELETE`; foco trampa y retorno; éxito (`deleted` igual) → "Administrador eliminado" **sin** afirmar cierre de sesiones; 404 → "ya no existe"; 403 protegido; incierto → "Comprobar" (404 = figura eliminada; 200 = todavía figura); repetir pide confirmación nueva; cuenta eliminada por otro operador durante la edición.
7. **Concurrencia y sesión (US6)**: error de un formulario no afecta a otro; dos mutaciones sobre cuentas distintas simultáneas; segunda mutación sobre la misma cuenta deshabilitada; lista solapada (más lenta) no pisa una mutación confirmada (época); reconsulta fallida tras éxito no cambia el mensaje de éxito; 401 durante una mutación → cierre único de 001 sin éxito ni "incierto"; vencimiento y logout descartan todo; 20 operaciones intercaladas con logout/login → ninguna respuesta tardía modifica lista, mensajes o borradores; cambio de `adminId` desmonta formularios; mutación en vuelo al salir de la pantalla no muestra mensajes.
8. **Secretos**: espías de `console`, `localStorage`/`sessionStorage`/IndexedDB, `history`/`location`; ninguna contraseña ni el `input` de un 422 simulado aparece en ningún escenario; `ApiError` sin cuerpo; `onSubmit` con `preventDefault`; lint `no-console` falla ante `console.*` en `src/admins/**`.
9. **Textos y alcance**: búsqueda automatizada de términos internos (APIAdmin, bcrypt, token, endpoint, Postgres, SUPERADMIN-API) y de texto del servidor; sin acciones masivas, exportaciones, paginación, filtros ni rol editable; sin "no se aplicó" ante incierto.
10. **Accesibilidad y diseño**: axe sobre lista, panel, formularios, diálogos y estados; teclado completo; 320/768/1280 px sin desplazamiento horizontal de la página; foco según `contracts/admins-ui.md`.

### B. Contra APIAdmin real (marcadas como integración; no corren sin entorno ni bandera)

1. **CORS (P1)**: desde `http://localhost:5173`, listar, ver, crear, editar, restablecer y eliminar una cuenta descartable sin error de CORS; registrar el preflight de `POST`, `PATCH` y `DELETE`.
2. **Permisos (SC-013)**: con una cuenta `Admin` descartable, el admin de `.env` (si existe en el entorno de pruebas) y el token de una cuenta recién eliminada, intentar los cinco endpoints (y `PATCH` de contraseña): el resultado es 403, o 422 si el cuerpo es inválido, y el SUPERADMIN de pruebas verifica después que **no hubo cambios** ni se leyó información restringida.
3. **Contrato**: `POST` crea con rol `Admin` (el cuerpo no admite rol); `username` duplicado y email duplicado → 409; `PATCH` con `is_active:false` y con email; `PATCH` con `password` solo; `DELETE` → `{deleted}`; objetivo SUPERADMIN → 403 en `PATCH` y `DELETE`; 404 de cuenta inexistente.
4. **Username (PG-1)**: cuentas descartables creadas por el arnés con espacio y tilde (gestionables con codificación correcta); con `?`, `#` o `%` (solo creadas por el arnés, no por el panel) para documentar si el servidor las enruta correctamente. Registrar sin tocar el backend.
5. **Contraseñas y bcrypt (PE-4)**: en cuentas descartables, contraseñas de 72, 73 y 128 bytes UTF-8 (ASCII y multibyte) al crear y al restablecer: registrar si se aceptan, rechazan o truncan (p. ej. si inicia sesión una contraseña idéntica solo en los primeros 72 bytes). Solo documenta; no agrega reglas al panel. 422 de contraseña: **registrar** (sin imprimir el valor) si `detail` incluye `input` (evidencia de PE-1, **bloquea producción**).
6. **Sesiones (PE-2/PE-3)**: con cuentas descartables: tras desactivar, eliminar y restablecer, comprobar si un token emitido antes sigue siendo aceptado en una ruta de analíticas y qué responde `GET /me` y el login nuevo. Es evidencia de la limitación; el panel no la corrige.
7. **Resultado incierto**: forzar un corte de red después de enviar (herramienta del navegador o proxy de pruebas) para crear, editar, restablecer y eliminar; comprobar que el panel declara "no confirmado" sin éxito ni reintento, y que "Comprobar" distingue el resultado (excepto en restablecer).
8. **Limpieza**: al terminar, solo las cuentas de la corrida desaparecen; el SUPERADMIN y las cuentas preexistentes quedan intactas (verificado por una lista antes/después).

### C. Manual de accesibilidad y diseño

Teclado completo (orden, foco, Enter envía una vez), lector de pantalla (errores asociados, regiones de estado, diálogos, botones mostrar/ocultar con estado, nombres de acción con el usuario), 320 / 768 / 1280 px sin desplazamiento horizontal de la página, textos sin nombres internos, uso en celular real.

## Qué no es evidencia

Una prueba con mocks de 403/409/422, del CORS de los tres métodos, de la autorización del backend o del comportamiento del token; cambios locales de P1 sin ejecución; el éxito de un restablecimiento como prueba de revocación; haber ocultado el `input` de un 422 como solución de PE-1; credenciales de cuentas reales; una limpieza que pudiera borrar cuentas no creadas por la corrida.
