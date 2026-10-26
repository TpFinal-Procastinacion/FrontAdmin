# Quickstart: 005-perfil-admin

Guía de verificación de la implementación de 005 (2026-10-25). `FrontAdmin/` ya tiene SPA y herramientas de 001–004;
se incorporaron los cambios compartidos SP-1 a SP-7. El usuario indicó posponer la prueba del sistema real y la
muestra manual hasta después del spec 006; aquí se separa esa evidencia de las comprobaciones automáticas con mocks.

## Estado de implementación (2026-10-25)

**57/62 tareas verificadas**. Pendientes: T028/T036/T048/T054 (integración real) y T058 (revisión manual).

- `/perfil` y “Mi perfil” activos para Admin/SUPERADMIN, incluido retorno seguro tras login. Una consulta nueva al
  abrir; carga inicial sin formularios, errores con Reintentar y refresco no bloqueante.
- Una sola copia confirmada del perfil en `SessionProvider`; `applyProfile` exige generación/adminId vigentes,
  no cambia la generación ni persiste email. Email nulo admitido por el adapter compartido.
- Email con borrador separado, recorte de extremos, formato básico y longitud en puntos de código. Guarda solo
  email; muestra éxito tras un perfil válido de la misma cuenta. “Verificar” solo lee y conserva el borrador.
- Contraseñas actuales/nuevas/confirmación en el componente; mostrar/ocultar accesible, validación local sin
  truncado ni recorte, envío de los dos campos admitidos. Un 403 indica clave actual incorrecta. Un 200 válido
  limpia la sesión local y muestra “Cambiaste tu contraseña. Ingresá nuevamente”.
- Red/5xx/respuesta inválida de escritura: resultado no confirmado; sin repetición automática ni éxito anticipado.
  La contraseña no ofrece Verificar. Los dos formularios mantienen estados y bloqueos independientes.
- Lecturas abortadas al salir y al comenzar una escritura de email; `profileEpoch` evita que una lectura solapada
  revierta un guardado. Las escrituras solo se abortan al terminar la sesión: su éxito vigente al abandonar
  actualiza el perfil compartido o cierra localmente la sesión, sin mensajes fuera de la pantalla.
- Errores normalizados al parsear: se descartan input/msg/ctx/texto/cuerpo. Solo se conservan kind, estado,
  ubicación/código de validación e indicador textual. El export histórico `detail` queda vacío. No hay cuerpo ni cause.
- Arnés real con habilitación explícita, cuentas Admin identificadas por corrida, registro de propiedad y
  verificación de identidad/rol antes de limpiar; contraseñas generadas en ejecución y redacción de reportes.
- No se modificaron APIAdmin, ETL, la spec ni `docs/contrato-apiadmin.md`. No se añadieron dependencias.

**Equivalencias de rutas de tasks.md**: el setup real es `tests/setup.integration.ts`; el arnés vive en
`tests/integration-real/harness.ts`. La matriz T051 se prueba con la sesión/pantalla reales en
`tests/integration/profile-matrix-cleanup.test.tsx`, `profile-session.test.tsx` y `profile-secrets.test.tsx`, en lugar
de duplicar los hooks en un test unitario. Los mensajes de error están en `copy.ts`, `OperationNotice.tsx` y los
mapeos fijos de cada hook. SP-7 ya estaba configurado globalmente y se verificó con una entrada de lint en memoria.

**Límites**: los tests automáticos no prueban CORS real, códigos efectivos de APIAdmin, revocación de sesiones ni
el comportamiento de bcrypt. Las pruebas reales preparadas no se ejecutaron; su corrida y la matriz manual B/C
siguen pendientes. La prueba de resultado incierto por proxy verifica el transporte, y todavía requiere observar
la interfaz desde navegador. La matriz completa de truncamiento por bytes y alta debe registrarse al ejecutar B.
## Prerrequisitos

| Prerrequisito | Para qué | Estado auditado (2026-10-25) |
|---|---|---|
| 001 implementado con SP-1 a SP-7 y G-TEST resuelto | todo | aplicado y verificado automáticamente |
| Decisiones de clarify (Q-1 = B, Q-2, DP-1 a DP-4, A-3) | formularios | **cerradas** (2026-10-14) |
| APIAdmin (FastApi) con PostgreSQL de **pruebas** | pruebas reales | por preparar |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi, verificado **también para `PATCH`** contra la instancia real (P1) | navegador real | no configurado |
| Cuenta `SUPERADMIN` de pruebas y credenciales tomadas de variables de entorno locales (p. ej. `E2E_SUPERADMIN_USER`, `E2E_SUPERADMIN_PASSWORD`); **nunca** en el repositorio ni en estos documentos | arnés de integración | por crear |
| Bandera explícita `E2E_ALLOW_MUTATIONS=1` y `E2E_TEST_API_URL` | permitir pruebas que modifican datos | arnés preparado; ejecución diferida |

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

## Evidencia automática y pendientes — 2026-10-25

| Escenario | Resultado | Evidencia |
|---|---|---|
| A1 perfil | PASS simulado | profile-page, profile-adapters, use-profile-load; roles, null, carga, 401/404/inactivo/rol inválido, lectura nueva y retry |
| A2 email | PASS simulado | email-policy, email-form, profile-session: confirmación, cuerpo exacto, recorte, conflictos, errores, incierto y Verificar sin otro PATCH |
| A3 contraseña | PASS simulado | password-rules, password-field, password-form, session-end-password-changed; 403 local, 422 sin eco, no confirmado y cierre local |
| A4 concurrencia | PASS simulado | profile-session y use-profile-load: PATCH al abandonar, épocas, guardado vs lectura, borrador preservado, 20 escrituras pendientes y siguiente login |
| A5 limpieza / secretos | PASS simulado | profile-secrets y profile-matrix-cleanup, guard de identidad del reducer: éxito, errores, salida, logout/expiración/401 y descarte |
| A6 textos / integridad | PASS estático y UI | profile-copy/profile-integrity, api-errors y regla no-console verificada con lintText |
| B integración real | NO EJECUTADA | T028/T036/T048/T054 preparadas; diferidas hasta después de 006. No certifica P1, PE-1, PE-2 ni PE-4 |
| C accesibilidad | PASS automático / PENDIENTE manual | profile-page.a11y con axe, leyendas, errores asociados, foco y Enter; faltan lector y 320/768/1280 reales (T058) |

### Comandos y resultado final

| Comprobación | Resultado |
|---|---|
| Checklist requirements.md (solo lectura) | PASS, 23/23 |
| npm.cmd run typecheck | PASS |
| npm.cmd run lint | PASS, sin errores ni warnings |
| npm.cmd run build | PASS, 165 módulos |
| Suite completa Vitest | PASS: 527 pruebas correctas y 18 reales omitidas; 71 archivos correctos y 7 omitidos |
| Regresiones de 001/002/003/004 | PASS dentro de la suite completa |
| Hooks before/after implement | No existe .specify/extensions.yml |
| Tareas | 57 verificadas; T028/T036/T048/T054/T058 pendientes de ejecución real/manual |

Se ejecutó la suite con `E2E_ALLOW_MUTATIONS=0` y `RUN_REAL_DEMOGRAPHICS=0` explícitos, respetando que la prueba
real del conjunto se haga después del 006. En PowerShell se usa `npm.cmd` por la política de ejecución de npm.ps1.
No hubo pruebas reales ni modificaciones de cuentas o bases en esta implementación.

### Ejecutar las pruebas reales después del 006

Las pruebas viven en el proyecto Vitest `integration-real` y se seleccionan con `npm.cmd run test:real`.
Sin `E2E_ALLOW_MUTATIONS=1`, `E2E_TEST_API_URL`, `E2E_SUPERADMIN_USER` y `E2E_SUPERADMIN_PASSWORD` se omiten.
Configurar esas variables solo con una instancia y una cuenta SUPERADMIN de **pruebas**; no guardar credenciales en
archivos versionados ni pegarlas en reportes. `E2E_PANEL_ORIGIN` por defecto es `http://localhost:5173`.

`harness.ts` genera identificadores e identidades propias; crea solo cuentas Admin descartables. Antes de limpiar,
exige que la cuenta esté registrada por la corrida, tenga su prefijo y siga siendo Admin. No borra al SUPERADMIN
ni cuentas preexistentes. Las contraseñas generadas no son enumerables en el objeto de cuenta y los reportes se redactan.

- `profile-get.real`: perfil propio, cuenta eliminada y preflight. Completar comprobación desde navegador real.
- `profile-email.real`: perfil confirmado, duplicado entre cuentas propias y longitud inválida enviada solo por el arnés.
- `profile-password.real`: errores y guardia PE-1, token anterior y segunda sesión, respuestas a cambios ASCII/multibyte.
  La guardia PE-1 puede fallar mientras persista el eco del servidor. Completar y registrar B-4/B-5, incluidos alta y
  comparación de contraseñas distintas después del byte 72; no dar PE-4 por cerrado por una respuesta aceptada.
- `profile-uncertain.real`: requiere además `E2E_FAULT_PROXY_URL` configurado para perder solo la respuesta de PATCH
  **después** de aplicar el cambio. Comprueba el transporte y la lectura posterior; completar observación de la UI de
  email/contraseña en navegador. No simula ni certifica por sí solo ese comportamiento visual.

### Trazabilidad del plan

| Requisitos | Evidencia |
|---|---|
| FR-001–FR-009, SC-001/SC-002 | Ruta, roles, consulta/estado, rechazo por sesión y adapter sobre unknown |
| FR-010–FR-015, SC-003/SC-004/SC-005 | Email: política, borrador, PATCH exacto, perfil confirmado y Verificar |
| FR-016–FR-022, SC-006/SC-007/SC-013 | Contraseña: campos, validación, cuerpo exacto, incertidumbre y cierre local |
| FR-023–FR-026, SC-009 | No secretos en errores, contexto, storage, cookies, history o consola; limpieza de campos |
| FR-027–FR-031, SC-008/SC-010 | Identidad/época, escrituras al abandonar y resultados obsoletos descartados |
| FR-032/FR-033, SC-011 | Tokens, formularios, axe y teclado; layout/lector pendientes de T058 |
| FR-034, SC-012 | Mensajes fijos, sin texto del servidor, acciones de otras cuentas ni promesas de revocación |

## Pruebas reales de muestra local (25-10-2026)

PE-1 corregido en FastApi durante la preparación de muestra del 25-10-2026. Ver guía de muestra local para evidencia: 34 HTTP reales y 15 integración reales aprobados, 4 omitidos. La corrección no implica cerrar las demás matrices manuales o de producción.
