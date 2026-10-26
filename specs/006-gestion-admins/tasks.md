---

description: "Lista de tareas de 006-gestion-admins"
---

# Tasks: Gestión de Administradores

**Feature**: 006-gestion-admins. **Fecha**: 2026-10-14. **Rama Git observada**: main.
**Estado (2026-10-25)**: implementación y verificación automática entregadas: 66/74 tareas completadas. Pendientes T033/T043/T048/T053/T058/T065/T071 (matrices reales específicas) y T068 (revisión manual), reservadas para el siguiente paso acordado con el usuario. Equivalencias de archivos consolidados y evidencia en quickstart.md.

**Input**: [spec](./spec.md), [plan](./plan.md), [research](./research.md), [modelo del cliente](./data-model.md), [quickstart](./quickstart.md) y contratos de
[API](./contracts/admins-api.md), [UI](./contracts/admins-ui.md) y [cambios compartidos](./contracts/shared-changes.md). Constitution v0.2.1 (borrador).

**Prerrequisitos**: plan.md, spec.md, research.md, data-model.md, contracts/ y quickstart.md (todos presentes). Decisiones de clarify cerradas el 2026-10-14 (Q-1, DP-3 acotada, email/`PATCH`, 409, avisos de sesión, permisos/errores, dependencias, integración con 001/005). Los documentos se prepararon originalmente a mano; en esta implementación check-prerequisites.sh se ejecutó correctamente usando Git Bash, sin WSL.

**Tests**: se incluyen porque spec (SC-001–SC-014), plan (matriz de verificación) y research R17 exigen comprobación con mocks (MSW) y, aparte, integración real. Escribir primero los casos indicados, comprobar que fallan por comportamiento ausente y validarlos tras implementar. No añadir frameworks.

**Organización**: por historia de usuario de la spec (US1–US8); cada fase es un incremento verificable por separado. Orden de ejecución: US1–US5 (P1), US8 (P2, necesita el diálogo y el panel), US6 (P1 transversal: resultados inciertos, sesión y secretos de **todas** las operaciones, incluido el restablecimiento) y US7 (P2, accesibilidad y celular sobre todo lo anterior).

## Formato, alcance y reglas

Formato obligatorio: **- [ ] Tnnn [P?] [USn?] Descripción con rutas exactas**. Las rutas son relativas a `FrontAdmin/`. Las tareas de 001 se citan con prefijo **001:Tnnn** ([tasks de 001](../001-acceso-panel/tasks.md)) y las de 005 con **005:Tnnn** ([tasks de 005](../005-perfil-admin/tasks.md)).

- **[P]**: archivos distintos y sin dependencia pendiente. Nunca en paralelo: `AdminsPage.tsx`, `AccountPanel.tsx`, `src/api/client.ts`, `src/api/errors.ts`, `state.ts`, `copy.ts`, `error-messages.ts`, `useVerify.ts` ni los mismos tests/handlers.
- **[USn]**: solo en fases de historia. Setup, fundamento y cierre no llevan etiqueta.
- **Cambios en archivos de 001/005** (DG-1 a DG-7 de [shared-changes.md](./contracts/shared-changes.md)): se ejecutan en el módulo propietario y **solo esos cambios**; 001 y 005 están solo diseñados, así que T001 audita primero qué existe realmente. Si algo de 005 (`requestProtectedMutation`, SP-4, `PasswordField`, `operation.ts`, `email-policy.ts`, `password-rules.ts`, `no-console`) no está entregado, es **prerrequisito** de 005 y no se reimplementa en `src/admins/`. Los documentos de 001/005 no se modifican en estas tareas.
- **Decisiones cerradas que las tareas implementan**: restablecimiento de contraseña como acción separada con `PATCH` solo `password` y sin verificación por login (Q-1); rechazo de `/ ? # %` y de `me` al crear, sin transformar el valor (DP-3 acotada); política de email de 005, sin borrar el email, solo campos modificados, nunca `null` ni `""`, `is_active:false` se envía; 409 → "usuario o email pueden estar en uso" y "Comprobar usuario" solo del `username`; advertencia de sesiones existentes antes de desactivar, eliminar y restablecer; ruta y guard de 001.
- **Valores por defecto de propuestas sin aprobar** (DP-1, DP-2, DP-3b, DP-4b, DP-5, DP-6b y PT-1; ver plan "Puntos abiertos"): se implementa el valor por defecto indicado en el plan; cada tarea que depende de uno lo cita. Cambiarlo no exige rediseñar.
- **Secretos**: ninguna contraseña (ni el `input` de un 422) en almacenamiento, URL, consola, logs, caché, mensajes, notificaciones ni `ApiError`. Las contraseñas de las pruebas son valores ficticios generados en ejecución; nunca credenciales reales.
- **Pruebas reales**: solo con habilitación explícita (`E2E_ALLOW_MUTATIONS=1` y URL de pruebas), credenciales del SUPERADMIN de pruebas por variables de entorno, cuentas descartables identificadas por corrida y limpieza de **únicamente** las cuentas registradas por esa corrida (nunca preexistentes ni el SUPERADMIN). Una prueba con mocks nunca prueba códigos reales, CORS, autorización del backend, token ni el límite de bytes de bcrypt.
- No hay tareas para corregir APIAdmin (P1, P6/D5, PE-1 a PE-4, PG-1 a PG-3): se registran y se verifican. P6/D5 y PE-1 **bloquean producción**; ocultar la contraseña en la interfaz no corrige PE-1.
- La aceptación de permisos **no exige 403 uniforme**: exige que una cuenta sin permisos nunca lea información restringida ni ejecute una mutación (puede haber 422 antes).
- Sin dependencias de runtime nuevas. Fixtures simuladas identificadas como tales; nunca fallback de runtime.

## Phase 1: Setup y preparación compartida

**Propósito**: comprobar la base de 001/005 y preparar el trabajo propio de 006 sin duplicar sesión, cliente, errores ni políticas.

- [X] T001 Auditar la entrega de 001 y 005 en package.json, lockfile, eslint.config.js, src/api/{client,errors}.ts, src/api/adapters/admins.ts, src/session/{machine,storage,SessionProvider}.tsx, src/routes/{RequireSession,RequireRole}.tsx, src/app/{router,destinations}.ts(x), src/components/form/{TextField,PasswordField,Button,Alert}.tsx, src/components/ (¿existe un diálogo accesible?), src/profile/{operation,email-policy,password-rules}.ts y la operación `requestProtectedMutation`; registrar disponibilidad y desvíos en specs/006-gestion-admins/quickstart.md (prerrequisitos) sin confundir tareas escritas con implementación terminada. Referenciar 001:T009, T012, T024 y 005:T007, T009, T013, T030, T038, T040, T017.
- [X] T002 Tras la auditoría, **verificar** que el snapshot trae `generation`, `adminId`, `rol` y `sessionAbortSignal`, que `storage.ts` solo persiste credencial, `expiresAt`, zona y `username`/`rol`, y que `RequireRole([SUPERADMIN])` y `/acceso-denegado` existen tal como los define 001. Si faltan cambios de 005 (SP-3, SP-4, SP-5, SP-7, `operation.ts`, `email-policy.ts`, `password-rules.ts`), anotarlos como **bloqueo de orden** (001 → 005 fundamento → 006) en quickstart.md; no se reescriben en 006.
- [X] T003 Crear tests/msw/admins-handlers.ts y registrarlo en tests/setup.ts sin pisar los handlers de 001/005: `GET /api/admin/admins`, `GET/PATCH/DELETE /api/admin/admins/{username}` y `POST /api/admin/admins` con un **almacén de cuentas simulado en memoria** (identificado como mock; incluye SUPERADMIN, cuentas `Admin`, una con email `null` y cuentas con `/`, `?`, `#`, `%` y `me` para FR-041), modos de error por solicitud (401, 403, 404, 409, 422 texto y lista, 5xx, red, 2xx de cuerpo inválido), delay controlable, contador de solicitudes por método y ruta, captura **solo estructural** del cuerpo (claves, nunca valores de contraseña) y un 422 simulado con `input` ficticio para probar el descarte. Los 422 de lista llevan `loc` `["body", campo]` y `type` de Pydantic.
- [X] T004 Registrar en specs/006-gestion-admins/quickstart.md y contracts/shared-changes.md el estado y responsable de DG-1 a DG-7, PT-1 y PT-2, P1 (middleware presente; origen sin configurar), P6/D5 y PE-1 (bloquean producción), PE-2 a PE-4, PG-1 a PG-3 y la autorización, separando evidencia simulada / real / manual / revisión de backend. Sin decidir negocio ni tocar APIAdmin.

**Checkpoint**: base y tooling identificados. El fundamento puede probarse con mocks aunque P1 siga abierto.

## Phase 2: Fundamento (DG-1, DG-2, DG-6, DG-7, módulo base de gestión)

**Propósito**: tipos, cliente con los tres métodos, errores sin secretos, reglas puras, adaptadores, estado, textos, diálogo y arnés real, antes de cualquier historia.

**⚠️ CRÍTICO**: ninguna historia puede empezar hasta completar esta fase.

- [X] T005 Crear src/admins/types.ts según data-model.md §§1–7: `AdminAccount`, `AccountAccess`, `ListLoad`, `PanelState`, `DetailLoad`, `OperationState`, `OpsByAccount`, `VerifyState`, `CreateDraft`, `EditDraft`, `ResetDraft`, `CreateBody`, `PatchEditBody`, `PatchResetBody`, `AttemptSnapshot` (sin contraseñas). Importa `OpIdentity` de src/profile/operation.ts. Promises y AbortControllers fuera de los reducers.
- [X] T006 [P] Escribir tests/unit/api-client-admins-methods.test.ts (DG-1, FR-003): `requestProtectedMutation` con `POST`, `PATCH` y `DELETE`; cuerpo JSON con `Content-Type` solo si hay cuerpo (`DELETE` sin cuerpo ni `Content-Type`); Bearer y `X-Client-Timezone` desde el cliente; compara `expectedGeneration` antes y después; `aborted` sin tratarse como error de negocio; 401 vigente cierra una vez y 401 de generación vieja no cierra la sesión nueva; con `forbidden: "caller"` un 403 vuelve al llamador sin redirección ni mensaje global; **ningún método se reintenta** (un 5xx o corte de red genera una sola solicitud); sin `console` ni registro del cuerpo. Prepara T007.
- [X] T007 Ampliar src/api/client.ts (DG-1) para que `requestProtectedMutation` acepte `method: "POST" | "PATCH" | "DELETE"` y `body?` opcional, conservando la semántica de 005:T009. No crear otra operación de escritura. Pasar T006; depende de 005:T009 (o de su equivalente auditado en T001).
- [X] T008 [P] Escribir tests/unit/api-errors-admins.test.ts (DG-2, FR-025): los 422 de `POST` y `PATCH` con `input` (contraseña ficticia) se normalizan sin `input`/`msg`/`ctx`/cuerpo (`JSON.stringify(error)` y `String(error)` no lo contienen); `field` es el último elemento de `loc` (`username`, `email`, `password`) y `code` el `type`; 409 → `conflict`, 404 → `notFound`, 403 → `forbidden`, 422 texto → `textDetail`. Prepara T009.
- [X] T009 Verificar T008 contra src/api/errors.ts (005:T007) y ajustar **solo** lo que falle (sin otra normalización paralela). Pasar T008; depende de 005:T007.
- [X] T010 [P] Escribir tests/unit/account-rules.test.ts (FR-009, FR-011, FR-012, FR-016, FR-017, FR-036, FR-038, FR-041, SC-003, SC-004): `accountAccess` → `protected` (SUPERADMIN), `unmanageable` (`/`, `?`, `#`, `%` y exactamente `me`, PT-1), `manageable`; `validateUsername` (2/3/100/101 puntos de código; `/ ? # %`; `" me "`, `"ME "`; no recorta ni cambia mayúsculas); `accountPath` con `encodeURIComponent` (espacio, tilde, `\`); `buildCreateBody` (email solo si, recortado, es válido y no vacío; nunca `role`, `null`, `""`, confirmación); `buildPatch` (solo campos modificados; `is_active:false` incluido; email no vaciable con email guardado; cuenta sin email y borrador vacío → sin cambio; `{}` = "Sin cambios"); `buildReset` (**solo** `{password}`, sin recortar). Prueba de propiedad: ningún cuerpo contiene `null`, `""`, `role`, `rol`, `username` en `PATCH`, `confirm` ni contraseña actual. Prepara T011.
- [X] T011 Crear src/admins/account-rules.ts con las funciones puras de T010, importando `normalize`/`validate`/`toRequestValue` de src/profile/email-policy.ts (DG-5; **no copiarlos**) y las reglas de contraseña de T015. Pasar T010; depende de T005 y de 005:T030.
- [X] T012 [P] Escribir tests/unit/admins-adapters.test.ts (FR-008, data-model §7): `AdminResponse` → `AdminAccount` descartando `created_by`/`created_at` y cualquier `password_hash`; rechaza `rol` fuera de `SUPERADMIN|Admin`, `is_active` no booleano, `admin_id` no entero, `username` no texto; lista válida solo si todos los elementos lo son y sin `username` repetido; éxito de `POST` solo con `rol === "Admin"` y `username` igual al enviado; éxito de `PATCH` solo con `adminId` y `username` de la cuenta objetivo; `DELETE` solo con `deleted` igual al `username`. Prepara T013.
- [X] T013 Crear src/admins/adapters.ts reutilizando el adaptador de `AdminResponse` de src/api/adapters/admins.ts (001:T012) y extendiéndolo solo si no expone `admin_id`/`is_active`. Pasar T012; depende de T005.
- [X] T014 [P] Escribir casos adicionales en tests/unit/password-rules.test.ts (DG-7, FR-011, FR-036): `validateNewPassword(next)` (8 a 128 por puntos de código, emoji incluido) y `confirmationMatches(next, confirm)` funcionan **sin** contraseña actual; no recortan ni transforman; las reglas "distinta de la actual" y "actual no vacía" siguen solo en el flujo de 005. Verificar que `operation.ts` exporta `OpIdentity` y el reducer de operación. Prepara T015.
- [X] T015 Si T014 falla, separar en src/profile/password-rules.ts (005:T038) las dos funciones sin romper el flujo de 005, y confirmar las exportaciones de src/profile/operation.ts (005:T013). Cambio mínimo en módulos de 005; pasar T014 y los tests existentes de 005.
- [X] T016 [P] Extender la regla `no-console` (DG-6) en eslint.config.js a src/admins/** (además de src/api/** y src/profile/**) con una comprobación que falle ante un `console.*` en src/admins/**. Depende de 005:T017.
- [X] T017 [P] Escribir tests/unit/admins-state.test.ts (FR-027, FR-028, FR-031, SC-007, data-model §§3, 5, 8): reducer de lista con `requestId` y `epoch` (una lista anterior no pisa una mutación confirmada; la reconsulta posterior sí se aplica; un fallo de reconsulta deja `staleNotice` sin cambiar el resultado de la mutación); `upsert`/`remove` por `username`; estado de operación **por cuenta** y de creación independientes; segunda mutación sobre la **misma** cuenta rechazada mientras haya `submitting` y permitida sobre otra; `discardedStale` por generación, `adminId` y `opId`; `submitting` no se reintenta. Prepara T018.
- [X] T018 Crear src/admins/state.ts con el reducer de lista, panel y operaciones de T017, usando `OpIdentity` de 005 y lectura del snapshot desde una **referencia**; sin efectos de red dentro del reducer. Pasar T017; depende de T005 y T015.
- [X] T019 [P] Escribir tests/unit/admins-error-messages.test.ts (FR-014, FR-019, FR-022, FR-025, FR-040, contracts/admins-api.md §Errores): tabla código × operación → texto fijo propio (409 de creación "El usuario o el email pueden estar en uso"; 409 de edición "Ese email ya está en uso"; 404 "Esa cuenta ya no existe"; 403 según `rol` del objetivo en pantalla: SUPERADMIN → "protegida", Admin → "sin permiso"; 422 por `field`+`code`: usuario longitud, usuario reservado, email largo, contraseña 8–128; 422 texto y otros 4xx → mensaje genérico de la operación); red y 5xx con textos distintos en lecturas; ningún texto contiene `msg`, `input` ni texto del servidor. Prepara T020.
- [X] T020 Crear src/admins/error-messages.ts y src/admins/copy.ts con los textos de contracts/admins-ui.md (marcados como propuestas de redacción). Pasar T019.
- [X] T021 [P] Escribir tests/unit/admins-api.test.ts (FR-007, FR-012, FR-017, FR-038, SC-003): `listAccounts`, `getAccount`, `createAccount`, `patchAccount` y `deleteAccount` arman la ruta solo con `accountPath`, usan el método y el cuerpo exactos, pasan `forbidden: "caller"`, `expectedGeneration` y señal; rechazan (error de programación) construir una ruta para una cuenta no `manageable`; ninguna operación reintenta. Prepara T022.
- [X] T022 Crear src/admins/api.ts sobre el cliente único (T007) y los adaptadores (T013), sin `fetch` propio. Pasar T021; depende de T007, T011, T013.
- [X] T023 [P] Escribir tests/unit/dialog.test.tsx (FR-021, FR-033, SC-006): diálogo modal accesible con foco atrapado, foco inicial configurable, Escape y cierre descartan, retorno del foco al control que lo abrió, opción para **bloquear el cierre mientras hay una operación en curso**, `role="dialog"`/`"alertdialog"`, `aria-labelledby`/`aria-describedby`. Prepara T024.
- [X] T024 Crear src/components/Dialog.tsx (y su CSS Module) solo si T001 comprobó que 001 no ofrece un diálogo accesible; si existe, adaptarlo con lo que exige T023. Sin biblioteca nueva. Pasar T023.
- [X] T025 [P] Escribir tests/unit/admins-harness.test.ts (FR-003, SC-013): el arnés real **se omite** sin `E2E_ALLOW_MUTATIONS=1` y URL de pruebas; genera `runId` y prefijo; registra cada cuenta creada; la limpieza **se niega** a borrar un `username` no registrado o con rol `SUPERADMIN` y con el registro vacío no borra nada; los reporteros redactan contraseñas y nunca imprimen el `input` de un 422. Prepara T026.
- [X] T026 Crear tests/integration-real/admins-harness.ts (extiende tests/integration-real/harness.ts de 005:T020 si existe) con habilitación explícita, credenciales del SUPERADMIN de pruebas por variables de entorno (nunca en el repositorio), creación de cuentas `Admin` descartables por llamada directa a la API, registro de lo creado, limpieza segura y redacción de reportes. Pasar T025.

**Checkpoint**: fundamento listo (cliente, errores, reglas, adaptadores, estado, textos, diálogo y arnés). Las historias pueden comenzar.

## Phase 3: User Story 1 — Acceso y lista de administradores (P1) 🎯 MVP

**Objetivo**: solo el SUPERADMIN entra a `/administradores` y ve la lista con carga, error, reintento y cuentas protegidas o no gestionables.
**Prueba independiente**: SUPERADMIN ve la lista; `Admin` por URL ve el acceso denegado con **0** solicitudes de gestión.

- [X] T027 [P] [US1] Escribir tests/integration/admins-access.test.tsx (FR-001, FR-002, SC-001): SUPERADMIN ve la página; `Admin` por URL directa llega a `/acceso-denegado` y el contador de solicitudes de gestión de MSW es **0**; la entrada de menú "Administradores" aparece solo para SUPERADMIN; sin sesión → login; no se define otro guard (se usa `RequireRole` de 001). Prepara T028.
- [X] T028 [US1] Aplicar DG-3 en src/app/destinations.ts y src/app/router.tsx (001): activar la entrada "Administradores" solo para SUPERADMIN y reemplazar el contenido "Próximamente" de `/administradores` por `AdminsPage`, **sin tocar** `RequireSession`, `RequireRole` ni `/acceso-denegado`. Registrar en contracts/shared-changes.md la corrección pendiente de "004 (antes 006)" en 001. Pasar T027; depende de T032 (puede usar un `AdminsPage` provisional hasta entonces).
- [X] T029 [P] [US1] Escribir tests/integration/admins-list.test.tsx (FR-005, FR-006, FR-008, FR-009, FR-031, FR-041, SC-002, SC-014): carga; lista; error de red y de servidor con textos distintos y "Reintentar"; respuesta inválida (rol desconocido, `is_active` no booleano, `username` repetido) sin datos parciales; 403 de la lista → "No tenés permiso para ver esta sección", sin datos y sesión intacta; arreglo vacío anómalo; solo "Usuario", "Email"/"Sin email", "Rol" y "Estado" (nunca `admin_id`, `created_by`, `created_at`, hashes ni tokens); SUPERADMIN como "Cuenta protegida" sin acciones; cuentas con `/`, `?`, `#`, `%` o `me` → texto y "Esta cuenta no se puede gestionar desde el panel", **sin solicitud con su `username`** y el resto de la lista intacto; "Actualizar" con fallo conserva la lista con aviso y "Reintentar". Prepara T030–T032.
- [X] T030 [US1] Crear src/admins/useAccountsList.ts: consulta al abrir, `requestId` y `epoch` (T018), aborto de la consulta anterior y al desmontar, identidad por referencia, 401 delegado a 001, "Actualizar"/"Reintentar". Pasar los casos de T029; depende de T018, T022.
- [X] T031 [P] [US1] Crear src/admins/components/AccountCard.tsx, AccountList.tsx y su CSS Module con los tokens de 001: tarjeta con Usuario, Email, Rol y Estado (texto "Activa"/"Inactiva"), etiqueta "Cuenta protegida", nota de cuenta no gestionable y botón "Gestionar {usuario}" solo para `manageable` (nombre accesible con el usuario). Pasar T029; depende de T011.
- [X] T032 [US1] Crear src/pages/AdminsPage.tsx con `key = ${generation}:${adminId}`, encabezado, "Actualizar", región de estado (`role="status"`/`"alert"`) y la lista (T030, T031). Sin consultas antes de montar y sin guard propio. Pasar T029; depende de T030, T031.
- [ ] T033 [US1] Escribir tests/integration-real/admins-permissions.real.test.ts (marcada integración; SC-013, quickstart B-2): con una cuenta `Admin` descartable y el token de una cuenta recién eliminada (y el admin de `.env` si existe en el entorno de pruebas) probar los cinco endpoints de gestión: la respuesta es 403, o 422 si el cuerpo es inválido, y el SUPERADMIN de pruebas verifica después que **no hubo cambios** ni se leyó información restringida. No exige 403 uniforme. Depende de T026; requiere entorno y P1 para la parte de navegador.

**Checkpoint**: MVP verificable con mocks (T027, T029). La evidencia real llega con T033.

## Phase 4: User Story 2 — Consultar los datos de una cuenta (P1)

**Objetivo**: abrir una cuenta `manageable` muestra sus datos, con detalle fresco desde `GET /{username}`.

- [X] T034 [P] [US2] Escribir tests/integration/admins-detail.test.tsx (FR-007, FR-008, FR-027, FR-028, FR-041): "Gestionar" muestra de inmediato la cuenta de la lista y emite `GET` con el `username` **codificado**; la respuesta válida reemplaza el baseline y alimenta la lista; 404 → "Esa cuenta ya no existe", cierra el panel y reconsulta la lista; red/5xx → aviso no bloqueante con "Reintentar" y las acciones siguen disponibles; respuesta inválida o de otro `username` → aviso; una respuesta tardía de otra cuenta o de otra sesión se descarta; cuentas `protected`/`unmanageable` no abren panel; el foco va al encabezado del panel. Prepara T035–T037.
- [X] T035 [US2] Crear src/admins/useAccountPanel.ts: estado del panel (`none`/`create`/`account`), `DetailLoad` con `requestId`, aborto al cambiar de cuenta o desmontar, baseline desde lista/detalle, `upsert` en la lista, cierre ante 404. Pasar los casos de T034; depende de T018, T022.
- [X] T036 [US2] Crear src/admins/components/AccountPanel.tsx y su CSS Module: datos de la cuenta, contenedor para el formulario de edición y las acciones "Restablecer contraseña…" y "Eliminar…" (inicialmente deshabilitadas/ausentes hasta US4, US5 y US8) y foco al encabezado. Depende de T031, T035.
- [X] T037 [US2] Integrar el panel en src/pages/AdminsPage.tsx (botón "Gestionar", panel único, cierre y foco). Pasar T034; depende de T032, T036.

**Checkpoint**: lista y detalle completos con mocks.

## Phase 5: User Story 3 — Crear un administrador (P1)

**Objetivo**: crear una cuenta `Admin` con validación local, conflicto 409 y "Comprobar usuario".

- [X] T038 [P] [US3] Escribir tests/integration/admins-create.test.tsx (FR-010–FR-014, FR-024–FR-026, SC-003, SC-004, SC-007): campos "Usuario", "Email (opcional)", "Contraseña", "Confirmar contraseña" y rol "Admin" fijo como texto (sin control de rol); validación local sin solicitud (usuario 2/101 caracteres, `/ ? # %`, `" me "`; contraseña 7/129; confirmación distinta; email inválido) con el foco en el primer campo con error; mayúsculas del usuario preservadas; cuerpo exacto `{username,password[,email]}` sin `role`, `null` ni `""`; 201 válido (rol `Admin`, mismo `username`) → "Administrador creado", contraseñas vaciadas y ocultas, formulario cerrado, foco a "Nueva cuenta", reconsulta; 201 con rol `SUPERADMIN` o `username` distinto → resultado no confirmado; 409 → "El usuario o el email pueden estar en uso" con datos conservados salvo contraseñas; "Comprobar usuario" (200 → "Ese usuario ya existe"; 404 → "No existe una cuenta con ese usuario. Revisá también el email." **sin** afirmar email libre; **cero** `POST` adicionales); 422 por campo sin `input`/`msg`; doble envío por clic y Enter = una solicitud; contraseñas ocultas con mostrar/ocultar anunciado. Prepara T039–T042.
- [X] T039 [US3] Crear src/admins/useCreateAccount.ts: validación (T011), envío con `OpIdentity`, mapeo con T020, 201 validado con T013, `upsert` + reconsulta (época), limpieza de contraseñas, sin reintentos y `AttemptSnapshot` sin contraseña para el resultado incierto. Pasar T038; depende de T018, T022.
- [X] T040 [P] [US3] Crear src/admins/components/CreateAccountForm.tsx y su CSS Module sobre `TextField`/`PasswordField` (`autocomplete="new-password"`, valor controlado), errores con `aria-describedby`/`aria-invalid`, `onSubmit` con `preventDefault` y botón "Crear cuenta" ("Creando cuenta…" en curso, deshabilitado). Pasar T038; depende de T011, T020.
- [X] T041 [US3] Crear src/admins/useVerify.ts con la comprobación `createUsername` (`GET /{username}` del usuario escrito; solo existencia; 404 no implica email libre; lectura manual con identidad y `requestId`). Se amplía en T060. Pasar los casos de "Comprobar usuario" de T038; depende de T022.
- [X] T042 [US3] Integrar "Nueva cuenta" y el formulario en src/pages/AdminsPage.tsx (panel `create`, foco, región de estado y mensaje de éxito). Pasar T038; depende de T037, T039, T040, T041.
- [ ] T043 [US3] Escribir tests/integration-real/admins-create.real.test.ts (quickstart B-3, B-4): `POST` crea con rol `Admin` (el cuerpo no admite rol); `username` y email duplicados → 409; cuentas descartables con espacio y tilde en el `username` gestionables con codificación correcta; cuentas con `? # %` **creadas por el arnés** (no por el panel) solo para documentar el enrutamiento (PG-1). Registrar sin tocar el backend. Depende de T026.

## Phase 6: User Story 4 — Editar una cuenta (P1)

**Objetivo**: editar email y estado con solo los campos modificados y aviso previo de desactivación.

- [X] T044 [P] [US4] Escribir tests/integration/admins-edit.test.tsx (FR-015–FR-020, SC-003, SC-005, SC-007): el formulario inicia con los datos de la cuenta; "Sin cambios" deshabilita "Guardar cambios"; "Hay cambios sin guardar"; usuario y rol de solo lectura; solo se envía lo modificado (`{email}`, `{is_active}` o ambos) y **nunca** `password`, rol, `username`, `null` ni `""`; **`is_active:false` se envía como `false`**; el email tiene recorte de extremos, formato básico y no se puede vaciar con email guardado ("El email no puede quedar vacío"); cuenta sin email y borrador vacío → sin cambio; aviso de desactivación visible **antes** del botón, asociado por `aria-describedby`, sin lenguaje de revocación; 200 válido de la misma cuenta → "Cambios guardados", baseline actualizado, `upsert` + reconsulta; 409 → "Ese email ya está en uso"; 404 → "Esa cuenta ya no existe" (descarta borrador y reconsulta); 403 por objetivo SUPERADMIN → "protegida"; 403 con objetivo `Admin` → "sin permiso" sin cierre de sesión; un refresco no pisa un borrador sucio; doble envío = una solicitud. Prepara T045–T047.
- [X] T045 [US4] Crear src/admins/useEditAccount.ts: borrador separado del baseline, `buildPatch`, estado de operación por cuenta, aviso de desactivación, mapeo de errores, 200 validado, descarte del borrador en 404; sin reintentos. Pasar T044; depende de T018, T022, T011.
- [X] T046 [P] [US4] Crear src/admins/components/EditAccountForm.tsx y su CSS Module: "Email" y "Estado" (control accesible con etiqueta visible), "Guardar cambios", errores asociados y `role="status"`/`"alert"`. Pasar T044; depende de T020.
- [X] T047 [US4] Integrar EditAccountForm en src/admins/components/AccountPanel.tsx. Pasar T044; depende de T036, T045, T046.
- [ ] T048 [US4] Escribir tests/integration-real/admins-edit.real.test.ts (quickstart B-3): `PATCH` con `is_active:false`, con email y con ambos; email duplicado → 409; objetivo SUPERADMIN → 403 en `PATCH`; cuenta inexistente → 404; verificar con `GET` que el estado coincide. Depende de T026.

## Phase 7: User Story 5 — Eliminar una cuenta con confirmación (P1)

**Objetivo**: eliminar con diálogo explícito, definitivo y sin afirmar cierre de sesiones.

- [X] T049 [P] [US5] Escribir tests/integration/admins-delete.test.tsx (FR-021–FR-023, SC-006): el diálogo identifica la cuenta por su usuario, dice que la eliminación es **definitiva**, advierte que las sesiones abiertas pueden seguir activas y ofrece "Eliminar"/"Cancelar" con **foco inicial en "Cancelar"** (DP-2 por defecto); Escape, "Cancelar" y cerrar → **cero** `DELETE`; foco atrapado y devuelto al control; no se envía nada antes de confirmar; mientras `submitting`, el cierre está bloqueado; 200 `{deleted}` igual al `username` → "Administrador eliminado" **sin** afirmar cierre de sesión ni corte de analíticas, `remove` local, reconsulta y foco al encabezado de la lista; 404 → "Esa cuenta ya no existe" + reconsulta; 403 por SUPERADMIN → "protegida"; doble envío = una solicitud; cuenta eliminada por otro operador durante la edición. Prepara T050–T052.
- [X] T050 [US5] Crear src/admins/useDeleteAccount.ts: apertura/cierre, envío con `OpIdentity`, `DELETE` validado (`deleted` igual), `remove` + reconsulta, mapeo de errores, bloqueo de cierre mientras envía; sin reintentos. Pasar T049; depende de T018, T022.
- [X] T051 [P] [US5] Crear src/admins/components/DeleteAccountDialog.tsx sobre `Dialog` (T024, `role="alertdialog"`, foco inicial en "Cancelar") con el texto de contracts/admins-ui.md. Pasar T049; depende de T020, T024.
- [X] T052 [US5] Integrar "Eliminar…" y el diálogo en src/admins/components/AccountPanel.tsx y src/pages/AdminsPage.tsx (cierre del panel de la cuenta eliminada). Pasar T049; depende de T047, T050, T051.
- [ ] T053 [US5] Escribir tests/integration-real/admins-delete.real.test.ts (quickstart B-3): `DELETE` → `{deleted}`; objetivo SUPERADMIN → 403; 404 de cuenta inexistente; las cuentas creadas por la cuenta eliminada quedan (con `created_by` nulo, no mostrado). Depende de T026.

## Phase 8: User Story 8 — Restablecer la contraseña de una cuenta Admin (P2)

**Objetivo**: acción separada con confirmación local, advertencia de sesiones y sin verificación por login.

- [X] T054 [P] [US8] Escribir tests/integration/admins-reset-password.test.tsx (FR-035–FR-040, FR-024–FR-026, SC-003, SC-010): la acción es **separada** de la edición y solo aparece para cuentas `manageable` (no para SUPERADMIN ni no gestionables); el diálogo identifica la cuenta, pide "Contraseña nueva" y "Confirmar contraseña nueva" (ocultas por defecto), no pide la contraseña actual; validación local (<8, >128 por puntos de código, emoji, confirmación distinta) sin solicitud y sin recortar; advertencia de sesiones visible **antes** del botón; cuerpo **solo** `{password}`; éxito → "Contraseña restablecida" sin mostrar la contraseña, campos vaciados y ocultos, diálogo cerrado, reconsulta; red/5xx/200 inválido → resultado no confirmado con el texto de contracts/admins-ui.md, **sin** "Comprobar", sin reintento automático y **ninguna solicitud de login**; las contraseñas se mantienen solo en memoria del componente mientras el diálogo siga abierto en estado incierto y se vacían al cerrar; reenvío manual = solicitud nueva; 404, 403 por SUPERADMIN, 422 y otros 4xx → textos de FR-040 sin `msg`/`input`; doble envío = una solicitud. Prepara T055–T057.
- [X] T055 [US8] Crear src/admins/useResetPassword.ts: validación (`validateNewPassword`, `confirmationMatches`, T015), `buildReset`, envío con `OpIdentity`, 200 validado, limpieza de contraseñas, estado incierto sin `AttemptSnapshot`, bloqueo de cierre mientras envía; sin reintentos ni verificación. Pasar T054; depende de T018, T022.
- [X] T056 [P] [US8] Crear src/admins/components/ResetPasswordDialog.tsx sobre `Dialog` con dos `PasswordField` (`autocomplete="new-password"`), advertencia previa, errores asociados, `onSubmit` con `preventDefault` y botón "Restablecer contraseña". Pasar T054; depende de T020, T024.
- [X] T057 [US8] Integrar "Restablecer contraseña…" y el diálogo en src/admins/components/AccountPanel.tsx. Pasar T054; depende de T052, T055, T056.
- [ ] T058 [US8] Escribir tests/integration-real/admins-reset.real.test.ts (quickstart B-3, B-5): `PATCH` solo con `password` sobre cuentas descartables; objetivo SUPERADMIN → 403; contraseñas de 72, 73 y 128 bytes UTF-8 (ASCII y multibyte) al crear y restablecer: **registrar** si se aceptan, rechazan o truncan en silencio (PE-4; solo documenta, sin regla nueva en el panel); 422 de contraseña: registrar **sin imprimir el valor** si `detail` incluye `input` (evidencia de PE-1, bloquea producción). Las comprobaciones de login con las cuentas descartables son **del arnés**, no del producto. Depende de T026.

## Phase 9: User Story 6 — Sesión, resultados inciertos y respuestas tardías (P1, transversal)

**Objetivo**: ninguna operación afirma éxito sin confirmación, nada se repite solo, y las respuestas de otra sesión o desordenadas no modifican la pantalla.

- [X] T059 [P] [US6] Escribir tests/integration/admins-uncertain.test.tsx (FR-029, FR-039, SC-008): red caída, 5xx y 2xx de cuerpo inválido en crear, editar y eliminar → "no pudimos confirmar", **sin** éxito, sin afirmar que no ocurrió, sin cerrar la sesión y **sin** solicitudes automáticas adicionales (contador de MSW); "Comprobar" por `GET /{username}`: crear (200 → existe; 404 → "No figura creada en este momento"), editar (coincide con lo intentado → "figuran aplicados"; si no → "no figuran aplicados en este momento"), eliminar (404 → "figura eliminada"; 200 → "todavía figura"), siempre con la salvedad "es el estado en este momento: una solicitud perdida podría procesarse después"; "Comprobar" fallido deja el estado incierto; una comprobación no modifica un borrador; un reintento manual es una operación nueva y la eliminación pide confirmación nueva; el restablecimiento **no** ofrece "Comprobar". Prepara T060.
- [X] T060 [US6] Ampliar src/admins/useVerify.ts (crear/editar/eliminar con `AttemptSnapshot`) y conectar el estado `uncertain` y los botones "Comprobar"/"Cerrar" en useCreateAccount.ts, useEditAccount.ts, useDeleteAccount.ts y sus componentes. Pasar T059; depende de T041, T045, T050, T057.
- [X] T061 [P] [US6] Escribir tests/integration/admins-session-order.test.tsx (FR-027, FR-028, FR-030, FR-031, SC-005, SC-009): 401 durante una mutación → cierre único de 001 sin éxito ni "incierto" y sin repetir; 401 de una generación anterior no cierra la sesión vigente; vencimiento, logout y cambio de `adminId` abortan, vacían la pantalla (borradores, contraseñas, resultados) y descartan respuestas tardías; **20 operaciones intercaladas** con logout/login sin que ninguna respuesta tardía modifique lista, mensajes ni borradores; lista solapada más lenta no pisa una mutación confirmada (`epoch`); reconsulta fallida tras un éxito no cambia el mensaje de éxito; mutación en vuelo al salir de la pantalla (sesión vigente) no aborta ni muestra mensajes, y reabrir consulta de nuevo; errores y operaciones de una cuenta no bloquean a otras; segunda mutación sobre la misma cuenta deshabilitada con motivo visible. Prepara T062.
- [X] T062 [US6] Ajustar src/admins/state.ts y los hooks para satisfacer T061 (identidad por referencia, no abortar mutaciones al desmontar y sí las lecturas, bloqueo por cuenta, `epoch`). Pasar T061; depende de T060.
- [X] T063 [P] [US6] Escribir tests/unit/admins-secrets.test.tsx (FR-024–FR-026, SC-010): espías sobre `console`, `localStorage`/`sessionStorage`/IndexedDB/cookies y `history`/`location` durante creación, edición, restablecimiento y eliminación, incluidos errores, desmontaje, logout, vencimiento y cambio de `adminId`: ninguna contraseña ni el `input` de un 422 simulado aparece; `ApiError` y `String(error)` sin cuerpo; contraseñas vacías y **ocultas** tras completar, cerrar, abandonar, cerrar sesión, vencer y cambiar de administrador (data-model §9); `onSubmit` siempre con `preventDefault`; el estado compartido de 001 no recibe contraseñas ni la lista. Prepara T064.
- [X] T064 [US6] Implementar o corregir la limpieza de contraseñas y borradores según data-model.md §9 en los hooks y componentes de formularios y diálogos. Pasar T063; depende de T062.
- [ ] T065 [US6] Escribir tests/integration-real/admins-sessions.real.test.ts (quickstart B-6, B-7; PE-2/PE-3): con cuentas descartables, tras desactivar, eliminar y restablecer, comprobar si un token emitido antes sigue aceptado en una ruta de analíticas y qué responden `GET /me` y el login nuevo (evidencia de la limitación; **no** se corrige ni se promete revocación); resultado incierto con corte de red forzado (proxy o herramienta del navegador, parte manual documentada) en crear, editar, restablecer y eliminar. Depende de T026, T060.

## Phase 10: User Story 7 — Uso en celular y con teclado (P2)

**Objetivo**: usable desde 320 px, por teclado y con lector de pantalla.

- [X] T066 [P] [US7] Escribir tests/a11y/admins.a11y.test.tsx (FR-032, FR-033, SC-012) con vitest-axe sobre lista, panel, formulario de creación, edición, diálogos de restablecer y eliminar, y los estados (carga, error, sin permiso, incierto): etiquetas visibles, errores asociados al campo, regiones `role="status"`/`"alert"`, botones mostrar/ocultar con estado, acciones de fila con el usuario en su nombre, foco inicial y retorno de los diálogos, orden de tabulación y operación completa solo con teclado. Prepara T067.
- [X] T067 [US7] Ajustar los CSS Modules y componentes de src/admins/components/** y src/pages/AdminsPage.tsx para 320 px (una columna, sin desplazamiento horizontal de la página; lista y panel apilados) y ≥ ~960 px (lado a lado), foco visible, estados con texto además de color y tokens de 001; corregir lo que reporte T066. Pasar T066; depende de T057, T064.
- [ ] T068 [US7] Ejecutar el escenario manual C de quickstart.md (teclado, lector de pantalla, 320/768/1280 px, celular real, textos sin términos internos) y registrar fecha y resultado en specs/006-gestion-admins/quickstart.md. Depende de T067.

## Phase 11: Polish y verificación transversal

- [X] T069 [P] Escribir y ejecutar tests/unit/admins-copy.test.ts (FR-020, FR-023, FR-034, SC-011): búsqueda automatizada en todos los textos de APIAdmin, bcrypt, token, endpoint, Postgres, hash, `detail`, `msg`, `input` y códigos HTTP; ningún texto reproduce mensajes del servidor; **ninguno afirma** que desactivar, eliminar o restablecer revoca el token o corta el acceso a las analíticas, ni dice "no se aplicó" ante un resultado incierto; no hay acciones masivas, exportaciones, paginación, filtros, rol editable ni gestión de usuarios de la app.
- [X] T070 [P] Escribir y ejecutar tests/unit/admins-integrity.test.ts (DG-1, DG-6, FR-002, FR-003, SC-002, SC-003): inspección estática de que src/admins/** no usa `console.*`, no accede a `localStorage`/`sessionStorage`/IndexedDB/cookies, no define `fetch`, cliente, guard, almacén de sesión ni política de email propios, no usa bibliotecas de caché de consultas ni `devtools`, no calcula ni persiste hashes y no contiene la cadena de rol en ningún cuerpo; que todas las llamadas de escritura pasan por `requestProtectedMutation` con `forbidden: "caller"`; y que ninguna ruta se arma sin `accountPath`.
- [ ] T071 Escribir tests/integration-real/admins-cors-cleanup.real.test.ts (quickstart B-1, B-8; P1): desde el origen configurado del panel, preflight y petición reales para `GET`, `POST`, `PATCH` y `DELETE`, registrando el resultado sin cerrar P1 por lectura; y verificación de la limpieza: al terminar solo desaparecen las cuentas registradas por la corrida y el SUPERADMIN y las cuentas preexistentes quedan intactos (lista antes/después). Depende de T026 y de P1 configurado en el entorno de pruebas.
- [X] T072 Actualizar specs/006-gestion-admins/contracts/shared-changes.md marcando DG-1 a DG-7, PT-1 y PT-2 como aplicados (con referencia a T006–T028) y el estado de P1, P6/D5, PE-1 (bloquea producción), PE-2 a PE-4, PG-1 a PG-3 y la autorización **sin darlos por resueltos sin evidencia real**. Sin tocar la spec, docs/contrato-apiadmin.md ni los documentos de 001/005.
- [X] T073 Actualizar specs/006-gestion-admins/quickstart.md con fecha y resultado de cada escenario A/B/C ejecutado, dejando explícito qué quedó verificado solo con mocks y qué requiere entorno real. Registrar como pendientes las decisiones sin aprobar (DP-1, DP-2, DP-3b, DP-4b, DP-5, DP-6b, PT-1) con el valor por defecto implementado.
- [X] T074 Ejecutar typecheck, lint y la suite completa de Vitest (unit, integración con MSW, a11y) con los comandos de 001; confirmar que el login, el layout, "Mi perfil" de 005 y las demás pantallas de 001 no se rompieron con DG-1 a DG-7 y que las pruebas `integration-real` no corren sin entorno ni bandera. Comprobar la matriz de trazabilidad de plan.md (FR-001–FR-041, SC-001–SC-014).

---

## Dependencias y orden de ejecución

### Dependencias entre fases

- **Setup (Phase 1)**: sin dependencias.
- **Fundamento (Phase 2)**: depende de Setup y **bloquea todas las historias**. Requiere además lo entregado de 001 y de 005 (T002).
- **US1 (Phase 3)**: tras el fundamento; MVP. T028 y T032 se coordinan (ruta y página).
- **US2 (Phase 4)**: tras T032.
- **US3 (Phase 5)**, **US4 (Phase 6)** y **US5 (Phase 7)**: tras US2 (necesitan el panel); independientes entre sí en lógica pero comparten `AdminsPage.tsx` y `AccountPanel.tsx` (integrar de a una).
- **US8 (Phase 8)**: tras US5 (reutiliza `Dialog`, el panel y el patrón de operación).
- **US6 (Phase 9)**: tras US3, US4, US5 y US8 (cubre las cuatro mutaciones).
- **US7 (Phase 10)**: tras US6.
- **Polish (Phase 11)**: tras las fases deseadas.
- **Pruebas reales** (T033, T043, T048, T053, T058, T065, T071): requieren T026, entorno de pruebas y P1; nunca bloquean el cierre con mocks.

### Grafo resumido

```text
Setup T001–T004
   └─> Fundamento T005–T026
          └─> US1 T027–T033 (MVP: lista y acceso)
                 └─> US2 T034–T037
                        ├─> US3 T038–T043 ─┐
                        ├─> US4 T044–T048 ─┤
                        └─> US5 T049–T053 ─┴─> US8 T054–T058 ─> US6 T059–T065 ─> US7 T066–T068 ─> Polish T069–T074
```

### Dependencias internas clave

| Flujo | Orden |
|---|---|
| Cliente con los tres métodos (DG-1) | T006 → T007 → T021/T022 |
| Errores sin secretos (DG-2) | T008 → T009 → T019/T020 |
| Reglas puras | T010 → T011 (necesita T015 y 005:T030) |
| Contraseña sin contraseña actual (DG-7) | T014 → T015 → T011 / T055 |
| Estado | T017 → T018 → T030 / T035 / T039 / T045 / T050 / T055 |
| Diálogo | T023 → T024 → T051 / T056 |
| Arnés real | T025 → T026 → T033 / T043 / T048 / T053 / T058 / T065 / T071 |
| Ruta y menú (DG-3) | T027 → T028 · T029 → T030/T031 → T032 |
| Incierto | T059 → T060 (T041, T045, T050, T057) |
| Sesión y secretos | T061 → T062 · T063 → T064 |

### Archivos compartidos (no editar en paralelo)

`src/pages/AdminsPage.tsx` (T032, T037, T042, T052), `src/admins/components/AccountPanel.tsx` (T036, T047, T052, T057), `src/api/client.ts` (T007), `src/api/errors.ts` (T009), `src/admins/state.ts` (T018, T062), `src/admins/copy.ts` y `error-messages.ts` (T020), `src/admins/useVerify.ts` (T041, T060), `src/profile/password-rules.ts` (T015), `tests/msw/admins-handlers.ts` (T003 y ampliaciones), `tests/integration-real/admins-harness.ts` (T026), `eslint.config.js` (T016).

## Ejemplos de ejecución en paralelo

- **Fundamento** (tras T005): T006, T008, T010, T012, T014, T016, T017, T019, T021, T023 y T025 (tests y utilidades en archivos distintos); luego T007/T009/T011/T013/T015/T018/T020/T022/T024/T026 según sus pruebas.
- **US1**: T027 y T029 (tests); T031 en paralelo con T030.
- **US3, US4, US5**: los tests (T038, T044, T049) y los componentes de formulario (T040, T046, T051) en paralelo; la integración en `AdminsPage.tsx`/`AccountPanel.tsx` de a una.
- **US6**: T059, T061 y T063 (tests) en paralelo.
- **Entre historias**: con un equipo, US3, US4 y US5 pueden avanzar en paralelo tras T037 si no se editan los archivos compartidos al mismo tiempo.

## Estrategia de implementación

1. **MVP**: Setup → Fundamento → US1 (acceso y lista). Detenerse y validar con mocks (T027, T029); la evidencia real llega con T033 cuando haya entorno y P1.
2. **Incrementos**: US2 (detalle), luego US3/US4/US5 (crear, editar, eliminar), US8 (restablecer), US6 (resultados inciertos, sesión y secretos de todas las operaciones), US7 (celular y teclado) y Polish.
3. **Cambios en 001/005**: DG-1 (T007), DG-2 (T009), DG-6 (T016) y DG-7 (T015) van en el fundamento; DG-3 (T028) en US1; DG-4 (`PasswordField`) y DG-5 (política de email) se consumen sin reimplementar. Cada uno con su prueba antes de implementar.
4. **Evidencia real**: ninguna prueba con mocks cierra P1, la autorización del backend, PE-1 (bloquea producción), PE-2, PE-4 ni PG-1; esas verificaciones viven solo en T033, T043, T048, T053, T058, T065 y T071, con cuentas descartables de la corrida y sin credenciales en documentos, logs ni resultados.

## Notas

- [P] = archivos distintos y sin dependencias pendientes. Cada tarea debe poder completarse sin contexto adicional con lo que cita.
- Confirmar que los tests fallen antes de implementar. Un commit por tarea o grupo lógico.
- Evitar: tareas vagas, conflictos en el mismo archivo, enviar `null`/`""`/rol/confirmación/contraseña actual, repetir mutaciones automáticamente, verificar contraseñas iniciando sesión desde el producto, prometer revocación de tokens, registrar o mostrar contraseñas, declarar resueltos problemas del backend por pruebas simuladas.
