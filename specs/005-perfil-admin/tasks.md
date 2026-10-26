---

description: "Lista de tareas de 005-perfil-admin"
---

# Tasks: Perfil del Administrador

**Feature**: 005-perfil-admin. **Fecha**: 2026-10-14. **Rama Git observada**: main.
**Estado (2026-10-25, /speckit.implement)**: implementación funcional entregada: 57/62 tareas verificadas. Consulta de perfil, edición de email y cambio de contraseña con cierre local, incluidos SP-1 a SP-7. T028/T036/T048/T054 tienen preparación de integración real y permanecen pendientes de ejecución; T058 requiere revisión manual. Las pruebas reales y manuales se difieren hasta después del 006 por indicación del usuario. Evidencia y equivalencias de rutas en quickstart.md.

**Input**: [spec](./spec.md), [plan](./plan.md), [research](./research.md), [modelo del cliente](./data-model.md), [quickstart](./quickstart.md) y contratos de
[API](./contracts/profile-api.md), [UI](./contracts/profile-ui.md) y [cambios compartidos](./contracts/shared-changes.md). Constitution v0.2.1 (borrador).

**Prerrequisitos**: plan.md, spec.md, research.md, data-model.md, contracts/ y quickstart.md (todos presentes). Decisiones de clarify cerradas el 2026-10-14 (Q-1 = B, Q-2, DP-1 a DP-4, A-3).

**Tests**: se incluyen porque spec (SC-001–SC-013), plan (matriz de verificación) y research R12 exigen comprobación con mocks (MSW) y, aparte, integración real. Escribir primero los casos indicados,
comprobar que fallan por comportamiento ausente y validarlos después de implementar. No añadir frameworks.

**Organización**: por historia de usuario del spec; cada fase es un incremento verificable por separado.

## Formato, alcance y reglas

Formato obligatorio: **- [ ] Tnnn [P?] [USn?] Descripción con rutas exactas**. Las rutas son relativas a `FrontAdmin/`. Las tareas de 001 se citan con prefijo **001:Tnnn** (ver [tasks de 001](../001-acceso-panel/tasks.md)).

- **[P]**: archivos distintos y sin dependencia pendiente. Nunca en paralelo: `ProfilePage.tsx`, `src/api/client.ts`, `src/api/errors.ts`, `src/session/machine.ts`, `SessionProvider.tsx`, `copy.ts`, `operation.ts` ni los mismos tests/handlers.
- **[USn]**: solo en fases de historia. Setup, fundamento y cierre no llevan etiqueta.
- **Cambios en archivos de 001** (SP-1 a SP-7 de [shared-changes.md](./contracts/shared-changes.md)): se ejecutan en el módulo de 001 y **solo esos cambios**; 001 ya tiene implementación; T001 audita sus capacidades y aplica los cambios pendientes. Los documentos de 001 no se modifican en estas tareas.
- **Solo cuenta propia**: ninguna tarea agrega acciones sobre otras cuentas, rol, `username` ni eliminación (006). Solo `GET /me`, `PATCH /me` y `PATCH /me/password`; nunca se envía `username` ni `admin_id`.
- **Decisiones cerradas que las tareas implementan**: cierre local tras cambiar la contraseña, sin presentarlo como revocación (Q-1 = B); email obligatorio, recortado y con formato básico, nunca `null` ni `""` (Q-2); ruta `/perfil`; consulta al abrir; "Verificar" solo para el email; solo `username`, `email` y `rol`; sin advertencia al abandonar con un borrador (A-3).
- **Secretos**: ninguna contraseña (ni el `input` de un 422) en almacenamiento, URL, consola, logs, caché, mensajes ni `ApiError`. Las contraseñas de las pruebas son valores ficticios generados en ejecución; nunca credenciales reales.
- **Pruebas reales**: solo con habilitación explícita (`E2E_ALLOW_MUTATIONS=1` y URL de pruebas), cuentas descartables identificadas por corrida y limpieza de **únicamente** las cuentas registradas por esa corrida (nunca preexistentes ni el SUPERADMIN). Una prueba con mocks nunca prueba códigos reales, CORS de `PATCH`, token ni el límite de bytes de bcrypt.
- No hay tareas para corregir APIAdmin (PE-1 a PE-4, P1): se registran y se verifican. PE-1 **bloquea producción**; ocultar la contraseña en la interfaz no la corrige.
- Sin dependencias de runtime nuevas. Fixtures simuladas identificadas como tales; nunca fallback de runtime.

## Phase 1: Setup y preparación compartida

**Propósito**: comprobar la base de 001 y preparar el trabajo propio de 005 sin duplicar sesión, cliente ni perfil.

- [x] T001 Auditar la entrega de 001 en package.json, lockfile, eslint.config.js, src/api/{client,errors}.ts, src/api/adapters/admins.ts, src/session/{machine,storage,SessionProvider}.tsx, src/routes/{RequireSession,RequireRole}.tsx, src/app/{router,destinations}.ts(x), src/pages/LoginPage.tsx y src/components/form/{TextField,PasswordField,Button,Alert}.tsx; registrar disponibilidad y desvíos en specs/005-perfil-admin/quickstart.md (prerrequisitos). Referenciar 001:T009, T012, T024, T038 y las tareas de sesión/cliente sin confundir tareas escritas con implementación terminada.
- [x] T002 Tras entregar 001, **verificar** que el snapshot trae `generation`, `adminId`, `rol` y `sessionAbortSignal`, que `storage.ts` solo persiste credencial, `expiresAt`, zona y `username`/`rol` (nunca email ni contraseña), y que el cierre de sesión de 001 (FR-024) limpia credencial y datos de la pestaña y navega a `/login` con `replace`. 005 solo los consume; si falta algo, registrar el desvío en quickstart.md y resolverlo en 001, no en archivos de 005.
- [x] T003 Crear tests/msw/profile-handlers.ts y registrarlo en tests/setup.ts sin pisar los handlers de 001: `GET /api/admin/admins/me`, `PATCH /api/admin/admins/me` y `PATCH /api/admin/admins/me/password` con fixtures **explícitamente simuladas** (perfil con y sin email), modos de error por solicitud (401, 403, 400, 409, 422 texto y lista, 5xx, red, 200 de cuerpo inválido), delay controlable, contador de solicitudes por método y ruta, captura **solo estructural** del cuerpo (claves, nunca valores de contraseña) y un 422 simulado que incluye `input` con un valor ficticio para probar el descarte.
- [x] T004 Registrar en specs/005-perfil-admin/quickstart.md y contracts/shared-changes.md el estado y responsable de DEP-1 a DEP-6 (SP-1 a SP-7), P1 con `PATCH`, PE-1 (bloquea producción), PE-2, PE-3, PE-4 (bytes) y P6/D5, separando evidencia simulada / real / manual y revisión de backend / contrato. Sin decidir negocio ni tocar APIAdmin.

**Checkpoint**: base y tooling identificados. El fundamento puede probarse con mocks aunque P1 siga abierto; T002 solo es gate de integración real.

## Phase 2: Fundamento (cambios compartidos SP-2 a SP-4 y SP-7, módulo base de perfil)

**Propósito**: tipos, errores sin secretos, cliente con escritura, perfil compartido actualizable, estado de operación, textos y arnés de pruebas reales, antes de cualquier historia.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta completar esta fase.

- [x] T005 Crear src/profile/types.ts según data-model.md §§1–4: `AdminProfile` (adminId, username, email | null, rol, isActive; sin `createdAt`), `ProfileAccess`, `OpIdentity`, `ProfileLoad`, `OperationState` (idle/submitting/success/fieldError/error/uncertain) y `NormalizedApiError`. Promises y AbortControllers fuera de los reducers.
- [x] T006 [P] Escribir tests/unit/api-errors.test.ts (SP-4, DEP-4, FR-025): la normalización devuelve `{ kind, fieldErrors: { field, code }[] | null, textDetail }` con `field` del último elemento de `loc` y `code` del `type`; **descarta** `input`, `msg`, `ctx` y el cuerpo crudo (`JSON.stringify(error)` y `String(error)` no contienen el valor ficticio de `input`; sin `cause` con la respuesta); distingue 401, 403, 404, 409 (`conflict`), 400 (`badRequest`), 422 lista y texto, 5xx, red, `invalidResponse` y `aborted`. Prepara T007.
- [x] T007 Ampliar src/api/errors.ts (SP-4): normalizar en el momento del parseo según T006, sumar `conflict` y `badRequest` a la taxonomía de 001 §4 sin romper los usos existentes y garantizar que `ApiError` no conserva el cuerpo. Pasar T006; depende de 001:T009.
- [x] T008 [P] Escribir tests/unit/api-client-mutation.test.ts (SP-3, DEP-3): `PATCH` con cuerpo JSON y `Content-Type`; Bearer y `X-Client-Timezone` desde el cliente (nunca desde la feature); compara `expectedGeneration` antes y después; aborta con `sessionAbortSignal` y devuelve `aborted` sin tratarlo como error de negocio; un 401 de la generación vigente cierra una sola vez y uno de generación vieja no cierra la sesión nueva; con `forbidden: "caller"` un 403 se devuelve al llamador **sin** redirección ni mensaje global; sin `console` ni registro del cuerpo. Prepara T009.
- [x] T009 Ampliar src/api/client.ts (SP-3) con la operación de escritura `requestProtectedMutation(path, { method: "PATCH", body, expectedGeneration, signal?, forbidden: "caller" | "global" })` que conserva Bearer, zona, composición de señales, comparación de generación, 401 único y normalización de T007. No debe registrar ni retener el cuerpo. Pasar T008; depende de T007.
- [x] T010 [P] Escribir tests/unit/profile-adapters.test.ts (FR-008, FR-014): `AdminResponse` válido (`rol` exactamente `SUPERADMIN` o `Admin`, `username` texto, `email` texto o `null`, `is_active` booleano, `admin_id` entero; `created_at` y `created_by` ignorados); inválidos (rol `admin`/`SUPERADMIN ` o ausente, `email` numérico, campos faltantes) → `invalidResponse` sin datos parciales; el 200 de `PATCH /me` exige además `adminId` y `username` iguales a la sesión; el 200 de contraseña exige `updated` texto. Prepara T011.
- [x] T011 Crear src/profile/adapters.ts reutilizando el adaptador de `AdminResponse` de 001 (001:T012) con las comprobaciones de T010; entrada siempre `unknown`. Pasar T010; depende de T005.
- [x] T012 [P] Escribir tests/unit/profile-operation.test.ts (data-model §4; FR-021, FR-027, FR-028): transiciones idle → submitting → success/fieldError/error/uncertain; `submitting` impide un segundo envío (clic y Enter); `aborted` o identidad/`opId` obsoletos vuelven a `idle` sin cambiar mensajes; 200 inválido, red y 5xx → `uncertain` (con `cause`) y **nunca** reintento automático, éxito ni cierre; estados independientes por formulario. Prepara T013.
- [x] T013 Crear src/profile/operation.ts: reducer común de operación con `OpIdentity { generation, adminId, opId }`, lectura del snapshot vigente desde una **referencia** (no del cierre) y descarte de respuestas obsoletas. Sin efectos de red dentro del reducer. Pasar T012; depende de T005.
- [x] T014 [P] Escribir tests/unit/session-apply-profile.test.ts (SP-2, DEP-2): `applyProfile(next, { expectedGeneration, expectedAdminId })` devuelve `applied` en `authenticated` con identidad vigente; `discarded` con otra generación, otro `adminId` o estado no autenticado (sin tocar el perfil); `rejected` ante rol desconocido o `is_active: false` aplicando el rechazo de 001 (FR-011/FR-013); no incrementa la generación; **nada del email llega a `sessionStorage`** (el esquema persistido sigue siendo el de 001). Prepara T015.
- [x] T015 Ampliar src/session/machine.ts y src/session/SessionProvider.tsx (SP-2) con la lectura del perfil del autenticado y el evento `PROFILE_UPDATED` / `applyProfile` según T014, sin persistir el email y sin crear una segunda copia del perfil. Pasar T014; depende de 001:T012 y de la máquina de 001.
- [x] T016 [P] Crear src/profile/copy.ts con **todos** los textos fijos de la pantalla (títulos, etiquetas "Usuario"/"Email"/"Rol", "Sin email registrado", "No se puede modificar desde aquí", errores de email y de contraseña de data-model §7, "Hay cambios sin guardar", "Guardando…", "Cambiando contraseña…", mensajes de resultado no confirmado distintos para conexión y servidor, aviso "Cambiaste tu contraseña. Ingresá nuevamente"), sin nombres de sistemas internos, sin lenguaje de revocación y sin texto del servidor. Depende de T005.
- [x] T017 [P] Configurar la regla de lint `no-console` (SP-7) en eslint.config.js para src/profile/** y src/api/**, con una comprobación que falle ante un `console.*` en esos directorios. Depende de 001:T001.
- [x] T018 Crear src/profile/api.ts con `fetchProfile`, `updateEmail(email)` y `changePassword(current, next)` sobre el cliente de T009 y los adaptadores de T011: cuerpos exactos (`{ email }` y `{ current_password, new_password }`), sin `username`/`admin_id`, sin confirmación, `forbidden: "caller"` solo en la contraseña, sin registrar argumentos ni respuestas. Depende de T009/T011.
- [x] T019 [P] Escribir tests/unit/e2e-harness.test.ts para el arnés de pruebas reales: no corre sin `E2E_ALLOW_MUTATIONS=1` y URL de pruebas; cada corrida genera `runId` y nombres con prefijo fijo; la limpieza borra **solo** cuentas registradas por esa corrida, verifica rol `Admin` y prefijo antes de borrar, no borra nada con el registro vacío y **nunca** toca preexistentes ni al SUPERADMIN; las contraseñas se generan en ejecución y no aparecen en logs, reportes ni resultados (redacción). Prepara T020.
- [x] T020 Crear tests/integration-real/harness.ts con las garantías de T019: lectura de credenciales de variables de entorno (p. ej. `E2E_SUPERADMIN_USER`, `E2E_SUPERADMIN_PASSWORD`, nunca en archivos del repositorio), alta de cuentas `Admin` descartables por llamadas directas a la API, registro de lo creado, limpieza propia al terminar y reporter con redacción. Pasar T019.

**Checkpoint**: fundamento verificable con mocks. Sin pantalla todavía; ninguna contraseña ni cuerpo de error puede llegar a UI, consola ni almacenamiento.

## Phase 3: US1 — Consultar mi perfil (P1) 🎯 MVP

**Objetivo**: pantalla "Mi perfil" en `/perfil` con carga, perfil (usuario, email, rol) y error con "Reintentar", delegando en 001 las reglas de sesión.
**Prueba independiente**: perfil con y sin email, red/5xx, 401/404/rol desconocido/`is_active: false` y sesión anterior.

- [x] T021 [P] [US1] Escribir tests/unit/use-profile-load.test.tsx (data-model §3, §6; research R4): una sola consulta vigente (una nueva aborta la anterior); `initial: true` sin formularios hasta tener perfil válido; `initial: false` conserva el perfil confirmado y muestra el fallo como aviso no bloqueante; una respuesta con `epoch` distinta o identidad obsoleta se descarta; "Reintentar" y "Verificar" quedan deshabilitados mientras haya un `PATCH` de email en curso. Prepara T022.
- [x] T022 [US1] Crear src/profile/useProfileLoad.ts con `requestId`, `profileEpoch`, bandera `initial` y aplicación del resultado mediante `applyProfile`. Pasar T021; depende de T013/T015/T018.
- [x] T023 [US1] Preparar tests/integration/profile-page.test.tsx para US1.1–8 con MSW (T003) y los mocks de sesión de 001: carga y luego solo usuario y rol (solo lectura, con "No se puede modificar desde aquí") y el campo email; `email: null` → vacío con "Sin email registrado"; **no** se muestran `admin_id`, `created_by`, `created_at`, `is_active`, hashes ni tokens; red/5xx → error con "Reintentar" y sin formularios; 401, 404, rol desconocido e `is_active: false` → reglas de 001 (cierre con su mensaje), no un error de la pantalla; logout y nuevo login → sin datos ni borradores previos; `Admin` y `SUPERADMIN` acceden por menú y por URL directa; sin sesión → login con retorno. Escribir antes de T026.
- [x] T024 [US1] Registrar la ruta `/perfil` (SP-1, DP-1 confirmada) en src/app/router.tsx con `RequireSession` y ambos roles, y activar la entrada "Mi perfil" en src/app/destinations.ts (hoy "Próximamente", 001:T038) sin tocar `/administradores`. Pasar los casos de ruta de T023; depende de 001:T038.
- [x] T025 [P] [US1] Crear src/profile/components/ProfileSummary.tsx y su CSS Module: lista de definiciones con "Usuario" y "Rol" (rótulo del layout de 001) en solo lectura y el texto "No se puede modificar desde aquí"; sin control de edición y sin depender solo del color. Depende de T016.
- [x] T026 [US1] Crear src/pages/ProfilePage.tsx y su CSS Module: `h1` "Mi perfil", montaje con `key` = `${generation}:${adminId}`, consulta al abrir (DP-2) con `useProfileLoad`, estados carga / perfil / error con "Reintentar" (sin formularios editables sin perfil válido) y `ProfileSummary`. Los formularios se montan en las historias siguientes. Pasar los casos de T023; depende de T022/T024/T025.
- [x] T027 [US1] Ejecutar los casos de T023 contra la pantalla integrada y comprobar SC-001 y SC-002 con los contadores de MSW (una solicitud `GET /me` al abrir; ninguna escritura). Validar T026.
- [ ] T028 [US1] Crear tests/integration-real/profile-get.real.test.ts (marcado, omitido sin entorno): con una cuenta descartable del arnés, `GET /me` desde `http://localhost:5173` sin error de CORS (P1) y con el perfil esperado; `GET /me` de cuenta eliminada → 404 (rechazo de 001). Registrar resultado y fecha en quickstart.md §B. Requiere T002, T020, P1 y entorno; no sustituye a T027.

**Checkpoint**: US1 es el MVP verificable con mocks; evidencia real en T028.

## Phase 4: US2 — Modificar mi email (P1)

**Objetivo**: formulario de email con borrador separado, política de email cerrada, éxito solo tras 200 válido, errores por campo y resultado incierto con "Verificar".
**Prueba independiente**: éxito, vacío, espacios, formato inválido, >255, 409, 422, 400, red/5xx/200 inválido y doble envío.

- [x] T029 [P] [US2] Escribir tests/unit/email-policy.test.ts (Q-2, FR-012, FR-013): `normalize` recorta solo espacios de los extremos (`"  Ana.Perez@Mail.com "` → `"Ana.Perez@Mail.com"`), sin tocar espacios internos ni mayúsculas; `validate` en orden: vacío o solo espacios → "Ingresá tu email"; formato básico (`ana`, `ana@`, `@mail.com`, `ana@mail`, `ana@@mail.com`, `a na@mail.com`, `.ana@x.com`, `ana@.com`, `ana@x..com`, caracteres de control → "Ingresá un email válido"; `ana@estudio.com.ar` y dominios de cualquier proveedor válidos); más de 255 caracteres **por puntos de código** tras el recorte → error de longitud; `toRequestValue` devuelve siempre el texto recortado y válido y **nunca `null` ni `""`**. Prepara T030.
- [x] T030 [US2] Crear src/profile/email-policy.ts con `normalize`, `validate` y `toRequestValue` como funciones puras según T029, sin restringir proveedores ni verificar por correo. Pasar T029; depende de T016.
- [x] T031 [US2] Preparar tests/integration/email-form.test.tsx para US2.1–13 con MSW: valor inicial y "Guardar email" deshabilitado sin cambios (incluido "mismo valor tras el recorte"); "Hay cambios sin guardar"; éxito **solo** tras 200 válido, con "Email actualizado", perfil mostrado y perfil compartido de 001 actualizados y sin nueva consulta; sin éxito anticipado ("Guardando…", valor guardado sin cambios); doble envío (clic y Enter) = una solicitud; vacío/solo espacios → "Ingresá tu email" sin solicitud y sin `null`/`""` (también con email guardado); recorte en el cuerpo enviado; formatos inválidos sin solicitud; >255 sin solicitud; 409 → "Ese email ya está en uso" con el borrador y el perfil intactos; 422 y 400 → mensajes fijos sin texto del servidor; cuerpo con solo `email`; red/5xx/200 inválido → "no pudimos confirmar", sin éxito ni reintento automático y con "Verificar", que **solo reconsulta `GET /me`** (cero `PATCH` adicionales), no cambia el texto del borrador y distingue "figura aplicado" de "no aplicado". Escribir antes de T033.
- [x] T032 [US2] Crear src/profile/useEmailForm.ts: `draft` (null = pristino), `dirty = trim(draft) !== (savedEmail ?? "")`, estado de operación de T013, captura de `OpIdentity` al enviar, incremento de `profileEpoch` al enviar y al terminar, `applyProfile` con el perfil confirmado y `verify` (`checking`/`appliedConfirmed`/`notApplied`). Un refresco del perfil cambia `savedEmail` pero no el borrador sucio. Depende de T018/T022/T030.
- [x] T033 [P] [US2] Crear src/profile/components/EmailForm.tsx y su CSS Module sobre `TextField`/`Button`/`Alert` de 001: `form` con `fieldset`/`legend`, etiqueta visible "Email", "Sin email registrado" cuando corresponda, "Hay cambios sin guardar", "Guardar email" ("Guardando…" en curso), error asociado con `aria-describedby`/`aria-invalid`, mensajes de estado con `role="status"`/`role="alert"` y "Verificar" solo en estado incierto. `onSubmit` siempre con `preventDefault`. Depende de T016/T032.
- [x] T034 [US2] Integrar EmailForm en src/pages/ProfilePage.tsx: coordinar `profileEpoch` con `useProfileLoad` ("Reintentar" y "Verificar" deshabilitados durante un `PATCH` de email), mostrar un fallo de refresco posterior a un éxito como aviso no bloqueante que **no** altera el mensaje de éxito, y mantener independiente el estado del formulario. Depende de T026/T033.
- [x] T035 [US2] Ejecutar los casos de T031 y comprobar SC-003, SC-004, SC-005 y SC-007 (parte email) con los contadores de MSW. Validar T034.
- [ ] T036 [US2] Crear tests/integration-real/profile-email.real.test.ts (marcado, omitido sin entorno): éxito con una cuenta descartable (200 con perfil completo coincidente con `GET /me`); duplicado con otra cuenta descartable → 409; valor de 256 caracteres enviado **directamente por el arnés** → 422 de lista (el panel ni siquiera lo envía); verificar que el panel nunca envía `null` ni `""`; preflight de `PATCH` desde el origen del panel (P1). Registrar resultado en quickstart.md §B. Requiere T020, P1 y entorno.

**Checkpoint**: email completo con mocks. Evidencia real en T036.

## Phase 5: US3 — Cambiar mi contraseña (P1)

**Objetivo**: formulario de contraseña con validación local, mostrar/ocultar accesible, error de campo para el 403, resultado incierto sin verificación automática y **cierre local** con aviso tras un éxito confirmado (no es revocación).
**Prueba independiente**: éxito, confirmación distinta, nueva corta/larga/igual, actual incorrecta, 422, 400, red, 5xx, 200 inválido, 401 y doble envío.

- [x] T037 [P] [US3] Escribir tests/unit/password-rules.test.ts (FR-017): confirmación = nueva; nueva de 8 a 128 caracteres **por puntos de código** (emoji, multibyte); nueva ≠ actual; actual solo no vacía (sin reglas de creación ni límites de longitud que impidan verificar una credencial existente); **ninguna contraseña se recorta, trunca ni transforma** (espacios de los extremos incluidos). Prepara T038.
- [x] T038 [US3] Crear src/profile/password-rules.ts con la validación pura de T037 y el mapa de errores de data-model §7. Pasar T037; depende de T016.
- [x] T039 [P] [US3] Escribir tests/unit/password-field.test.tsx (SP-5, DEP-5, FR-016): oculto por defecto; el control mostrar/ocultar es un botón con `aria-pressed` y estado anunciado, operable por teclado; valor controlado desde fuera (el padre puede vaciarlo y la visibilidad vuelve a oculto); `autocomplete` configurable (`current-password` / `new-password`); el valor nunca se escribe en atributos persistentes ni en logs. Prepara T040.
- [x] T040 [US3] Ampliar src/components/form/PasswordField.tsx (SP-5, 001:T024) según T039 sin romper su uso en el login. Pasar T039.
- [x] T041 [P] [US3] Escribir tests/unit/session-end-password-changed.test.tsx (SP-6, DEP-6, Q-1 = B): el cierre con motivo `passwordChanged` limpia credencial y datos del administrador **de la pestaña actual**, aborta la señal de la generación, incrementa la generación y navega a `/login` con `replace`; el login muestra "Cambiaste tu contraseña. Ingresá nuevamente" y **no** "Cerraste sesión"; ningún texto menciona revocación ni cierre de otras sesiones; el logout normal conserva su aviso; el botón Atrás no muestra contenido protegido. Prepara T042.
- [x] T042 [US3] Ampliar src/session/machine.ts, src/session/SessionProvider.tsx y src/pages/LoginPage.tsx (SP-6) con el motivo de cierre `passwordChanged` y su aviso (texto desde copy.ts o el catálogo de 001), sin revocar ni llamar a ningún endpoint de logout. Pasar T041; depende de T015 y de 001 (logout, FR-024).
- [x] T043 [US3] Preparar tests/integration/password-form.test.tsx para US3.1–15 con MSW: tres campos con etiqueta visible, ocultos y con mostrar/ocultar anunciado; confirmación distinta → "Las contraseñas nuevas no coinciden" sin solicitud; nueva corta/larga/igual a la actual → error de campo sin solicitud; cuerpo **solo** `current_password` y `new_password` (sin confirmación); **éxito (200 con `updated`) → campos vaciados, cierre local de la pestaña y login con "Cambiaste tu contraseña. Ingresá nuevamente"**, credencial y datos eliminados del almacenamiento de la pestaña; 403 → "La contraseña actual es incorrecta" en el campo, sesión abierta, sin "falta de permiso" y sin manejo global de 403; 422 texto y lista → mensajes fijos sin `msg` ni `input`; doble envío = una solicitud ("Cambiando contraseña…"); 400 → "Tu cuenta no permite cambiar la contraseña desde el panel" (data-model §7); red y 5xx con mensajes distintos, **sin** éxito, **sin** cierre y **sin** reintento automático (el texto explica la situación y las opciones; sin "Verificar" ni envío de credenciales); 200 con cuerpo inválido → no confirmado; 401 → cierre único de 001 y campos limpios. Escribir antes de T045.
- [x] T044 [US3] Crear src/profile/usePasswordForm.ts: tres valores y visibilidad solo en estado del componente, validación de T038, estado de operación de T013 con `OpIdentity`, solicitud sin reintento, mapeo de 403/422/400 por tabla fija, `uncertain` ante red/5xx/200 inválido y, ante un 200 válido de la identidad vigente, vaciado de campos y `endSession("passwordChanged")` (T042). Sin `console`, sin estado compartido ni caché. Depende de T013/T018/T038/T042.
- [x] T045 [P] [US3] Crear src/profile/components/PasswordForm.tsx y su CSS Module: formulario **separado** del de email, tres `PasswordField` ("Contraseña actual", "Contraseña nueva", "Confirmar contraseña nueva"), "Cambiar contraseña" ("Cambiando contraseña…" en curso), errores asociados a campo, mensajes `role="status"`/`role="alert"`, texto de resultado no confirmado con la redacción de contracts/profile-ui.md (propuesta) y `onSubmit` con `preventDefault`. Depende de T016/T040/T044.
- [x] T046 [US3] Integrar PasswordForm en src/pages/ProfilePage.tsx manteniendo su estado independiente del formulario de email. Depende de T034/T045.
- [x] T047 [US3] Ejecutar los casos de T043 y comprobar SC-003, SC-005, SC-006, SC-007 (parte contraseña) y SC-013. Validar T046.
- [ ] T048 [US3] Crear tests/integration-real/profile-password.real.test.ts (marcado, omitido sin entorno) solo con cuentas descartables: actual incorrecta → 403 con la sesión aún válida; nueva < 8 → 422 de lista (**registrar** si `detail` incluye `input`, sin imprimirlo: evidencia de PE-1, que bloquea producción); nueva igual a la actual → 422 texto; éxito → verificar que el token anterior **sigue siendo aceptado** (PE-2; misma pestaña y una segunda sesión de la misma cuenta); **límite de bcrypt en bytes (PE-4)**: contraseñas de 72, 73 y 128 bytes UTF-8 (ASCII y multibyte), registrando si se aceptan, rechazan o truncan en silencio (sin agregar reglas al panel); preflight de `PATCH` para `/me/password` (P1). Registrar resultados en quickstart.md §B. Requiere T020, P1 y entorno.

**Checkpoint**: contraseña completa con mocks; cierre local verificado. Evidencia real en T048.

## Phase 6: US4 — Operaciones independientes, sesión y respuestas tardías (P1)

**Objetivo**: cada formulario falla y se recupera por separado; ninguna respuesta de otra sesión o de otro administrador modifica nada; los secretos se limpian en cada salida.
**Prueba independiente**: fallos cruzados, operaciones simultáneas, 20 operaciones intercaladas con logout/login, cambio de `adminId` y matriz de limpieza.

- [x] T049 [US4] Preparar tests/integration/profile-session.test.tsx para US4.1–7: un error en un formulario no cambia campos, errores ni estado del otro; operaciones simultáneas con estado y bloqueo de envío propios; guardado en vuelo + logout o nuevo login (otra generación o `adminId`) → respuesta descartada sin actualizar perfil mostrado, perfil compartido ni mensajes; **20 operaciones intercaladas con logout/login** sin efecto tardío (SC-008); salir de la pantalla con un `PATCH` de email en vuelo → la respuesta de la sesión vigente actualiza el perfil compartido sin mensajes; con un cambio de contraseña en vuelo y un 200 válido de la sesión vigente → también cierre local; un 401 de una generación anterior no cierra la sesión vigente; perfil cambiado por otro medio → un refresco muestra el valor del servidor y conserva el borrador sin guardar; un fallo de consulta tras un guardado confirmado no se presenta como fallo del guardado. Escribir antes de T052.
- [x] T050 [P] [US4] Escribir tests/integration/profile-secrets.test.tsx (FR-023 a FR-026, SC-009): con espías sobre `console`, `localStorage`/`sessionStorage`/IndexedDB, cookies, `history`/`location` y el estado compartido de sesión, ninguna contraseña (ni el `input` ficticio de un 422) aparece en éxito, 403, 422, 400, 5xx, red, 200 inválido, desmontaje, logout, expiración, cambio de `adminId` y cierre local; los tres campos se vacían y se re-ocultan al completar, al abandonar la pantalla y al cambiar la identidad, y no se restauran al volver; `onSubmit` nunca navega ni modifica la URL; `ApiError` y mensajes no contienen secretos.
- [x] T051 [P] [US4] Escribir tests/unit/profile-matrix-cleanup.test.ts con la matriz de limpieza de data-model §9 (éxito de contraseña, éxito de email, abandonar, cambio de identidad/logout/expiración/401, respuesta tardía, `PATCH` en vuelo al abandonar) como tabla de casos sobre los hooks de T032 y T044.
- [x] T052 [US4] Completar el manejo de identidad y salida en src/pages/ProfilePage.tsx, src/profile/useEmailForm.ts y src/profile/usePasswordForm.ts: `key` por identidad, lectura del snapshot vigente por referencia, aborto de las **lecturas** al desmontar y **no** de los `PATCH`, descarte por `OpIdentity`, respuesta tardía de la sesión vigente que actualiza el perfil compartido sin mensajes, y vaciado de contraseñas en cada evento de la matriz. Pasar T049–T051; depende de T034/T046.
- [x] T053 [US4] Ejecutar los casos de T049, T050 y T051; registrar resultado en quickstart.md §A (puntos 4 y 5). SC-008, SC-009, SC-010.
- [ ] T054 [US4] Crear tests/integration-real/profile-uncertain.real.test.ts (marcado, omitido sin entorno): forzar un corte de red **después** de enviar el `PATCH` (herramienta del navegador o proxy de pruebas) con una cuenta descartable; comprobar que el panel declara "no confirmado" sin éxito ni cierre ni repetición automática, que "Verificar" del email distingue si el cambio se aplicó y que para la contraseña no hay verificación automática. Registrar resultado en quickstart.md §B. Requiere T020 y entorno; no la sustituyen los mocks.

**Checkpoint**: entrega funcional completa con mocks: consulta, email, contraseña con cierre local, sesión y secretos verificados.

## Phase 7: US5 — Uso en celular y con teclado (P2)

**Objetivo**: la pantalla se lee y opera a 320, 768 y 1280 px y solo con teclado, sin depender del color.
**Prueba independiente**: recorrido manual + pruebas automáticas de accesibilidad.

- [x] T055 [US5] Escribir tests/a11y/profile-page.a11y.test.tsx con vitest-axe sobre la pantalla con perfil, con errores de campo, con resultado no confirmado y con la contraseña visible: sin violaciones; etiquetas visibles, errores asociados (`aria-describedby`/`aria-invalid`), regiones `role="status"`/`role="alert"` sin mover el foco, botones mostrar/ocultar con `aria-pressed`, foco al primer campo con error tras un rechazo local, orden de tabulación = orden visual, Enter envía una sola vez. Escribir antes de T056/T057.
- [x] T056 [US5] Ajustar src/pages/ProfilePage.module.css y los CSS Modules de ProfileSummary, EmailForm y PasswordForm con los tokens de 001 (crema, azul oscuro, celeste): una columna desde 320 px con `min-width: 0` y sin desplazamiento horizontal de la página; en PC los formularios pueden ir en dos columnas sin cambiar el orden de lectura; foco visible; estados no dependientes solo del color. FR-032, SC-011.
- [x] T057 [US5] Completar teclado, semántica y anuncios en ProfilePage.tsx, EmailForm.tsx y PasswordForm.tsx: `fieldset`/`legend` por formulario, foco al primer campo con error tras una validación local rechazada, mensajes de carga/envío/éxito/incierto anunciados, botón ocupado en envío. Pasar T055; depende de T046.
- [ ] T058 [US5] Ejecutar quickstart.md §C: teclado completo, lector de pantalla (errores, estados y botones mostrar/ocultar), 320 / 768 / 1280 px sin desplazamiento horizontal de la página y textos sin nombres internos; registrar resultado y fecha. US5.1–4, SC-011.

## Phase 8: Polish y cierre

**Propósito**: integridad transversal, trazabilidad y documentación.

- [x] T059 [P] Escribir y ejecutar tests/unit/profile-copy.test.ts (FR-020, FR-034, SC-012, SC-013): búsqueda automatizada en todos los textos de la pantalla de APIAdmin, bcrypt, endpoint, Postgres, hash, `detail`, `msg`, `input` y códigos HTTP; ningún texto reproduce mensajes del servidor; ningún texto presenta el cierre local como revocación ni promete cerrar otras sesiones o dispositivos; no hay acciones sobre otras cuentas, rol, usuario ni eliminación; no existe advertencia al abandonar con un borrador de email (A-3).
- [x] T060 [P] Escribir y ejecutar tests/unit/profile-integrity.test.ts (SP-7, FR-004, FR-023): inspección estática de que src/profile/** y src/api/** no usan `console.*`; que los cuerpos de los dos `PATCH` contienen solo `email` o `current_password` y `new_password` (sin `username`, `admin_id`, confirmación, `null` ni `""`); que no hay accesos a `localStorage`/`sessionStorage`/IndexedDB/cookies desde src/profile/**; que no hay bibliotecas de caché de consultas ni `devtools`; que ningún módulo calcula, recibe ni persiste hashes; y que el 403 de `/me/password` es el único con `forbidden: "caller"`.
- [x] T061 Actualizar specs/005-perfil-admin/contracts/shared-changes.md marcando SP-1 a SP-7 como aplicados (con referencia a T005–T042) y el estado de P1 (con `PATCH`), PE-1 (bloquea producción), PE-2, PE-3, PE-4 y P6/D5 **sin darlos por resueltos sin evidencia real**; actualizar quickstart.md con fecha y resultado de cada escenario A/B/C ejecutado. Sin tocar la spec ni docs/contrato-apiadmin.md.
- [x] T062 Ejecutar typecheck, lint y la suite completa de Vitest (unit, integración con MSW, a11y) con los comandos de 001; confirmar que el login, el layout y las demás pantallas de 001 no se rompieron con SP-1 a SP-7 y que las pruebas `integration-real` no corren sin entorno ni bandera. Comprobar la matriz de trazabilidad de plan.md (FR-001–FR-034, SC-001–SC-013).

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias.
- **Fundamento (Phase 2)**: depende de Setup y **bloquea todas las historias**.
- **US1 (Phase 3)**: tras el fundamento; es el MVP (la pantalla y la ruta que alojan los formularios).
- **US2 (Phase 4)** y **US3 (Phase 5)**: tras T026; son independientes entre sí en lógica, pero ambas editan ProfilePage.tsx (integrar en T034 y luego T046).
- **US4 (Phase 6)**: tras US2 y US3 (necesita ambos formularios).
- **US5 (Phase 7)**: tras US2 y US3 como mínimo.
- **Polish (Phase 8)**: tras las fases deseadas.
- **Pruebas reales** (T028, T036, T048, T054): requieren T020, entorno y P1; nunca bloquean el cierre con mocks.

### Grafo resumido

```text
Setup T001–T004
   └─> Fundamento T005–T020
          └─> US1 T021–T028 (MVP: pantalla /perfil)
                 ├─> US2 email T029–T036 ─┐
                 └─> US3 contraseña T037–T048 ─┴─> US4 T049–T054 ─> US5 T055–T058 ─> Polish T059–T062
```

### Dependencias internas clave

| Flujo | Orden |
|---|---|
| Errores sin secretos | T006 → T007 → T009 / T011 / T018 |
| Cliente con escritura | T008 → T009 → T018 |
| Perfil compartido | T014 → T015 → T022 |
| Estado de operación | T012 → T013 → T032 / T044 |
| Arnés real | T019 → T020 → T028 / T036 / T048 / T054 |
| Consulta | T021 → T022 → T026 · T023/T024 → T026 |
| Email | T029 → T030 → T032 → T033 → T034 |
| Contraseña | T037 → T038 · T039 → T040 · T041 → T042 → T044 → T045 → T046 |
| Cierre local (Q-1 = B) | T041 → T042 → T044 → T043/T047 |

### Archivos compartidos (no editar en paralelo)

`ProfilePage.tsx` (T026, T034, T046, T052, T057), `src/api/client.ts` (T009), `src/api/errors.ts` (T007), `src/session/machine.ts` y `SessionProvider.tsx` (T015, T042), `LoginPage.tsx` (T042),
`copy.ts` (T016), `operation.ts` (T013), `useEmailForm.ts` (T032, T052), `usePasswordForm.ts` (T044, T052), `tests/msw/profile-handlers.ts` (T003 y ampliaciones), `tests/integration-real/harness.ts` (T020).

## Ejemplos de ejecución en paralelo

- **Fundamento** (tras T005): T006, T008, T010, T012, T014, T016, T017 y T019 (tests y utilidades en archivos distintos); luego T007/T009/T011/T013/T015 según sus pruebas.
- **US1**: T021 y T023 (tests); T025 en paralelo con T022/T024.
- **US2**: T029 y T031 (tests); T033 en paralelo con T030/T032.
- **US3**: T037, T039 y T041 (tests); T038, T040 y T045 en archivos distintos.
- **US4**: T050 y T051 en paralelo mientras se prepara T049.
- **Entre historias**: con un equipo, US2 y US3 pueden avanzar en paralelo tras T026 si no se edita ProfilePage.tsx al mismo tiempo.

## Estrategia de implementación

1. **MVP**: Setup → Fundamento → US1 (pantalla `/perfil` con consulta). Detenerse y validar con mocks (T027); la evidencia real llega con T028 cuando P1 esté verificado.
2. **Incrementos**: US2 (email) y US3 (contraseña con cierre local) son independientes; luego US4 (sesión y secretos), US5 (accesibilidad) y Polish.
3. **Cambios en 001**: SP-2, SP-3, SP-4 y SP-7 van en el fundamento; SP-1 en US1; SP-5 y SP-6 en US3. Cada uno con su prueba antes de implementar.
4. **Evidencia real**: ninguna prueba con mocks cierra P1 (con `PATCH`), PE-1 (bloquea producción), PE-2 ni PE-4; esas verificaciones viven solo en T028, T036, T048 y T054, con cuentas descartables de la corrida y sin credenciales en documentos, logs ni resultados.

## Notas

- [P] = archivos distintos y sin dependencias pendientes. Cada tarea debe poder completarse sin contexto adicional con lo que cita.
- Confirmar que los tests fallen antes de implementar. Un commit por tarea o grupo lógico.
- Evitar: tareas vagas, conflictos en el mismo archivo, enviar `null`/`""`/confirmación/`username`, presentar el cierre local como revocación, registrar o mostrar contraseñas, declarar resueltos problemas del backend por pruebas simuladas.
