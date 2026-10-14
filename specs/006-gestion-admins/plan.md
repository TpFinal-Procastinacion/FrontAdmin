# Implementation Plan: Gestión de Administradores

**Branch**: `006-gestion-admins` | **Date**: 2026-10-14 | **Spec**: [spec.md](spec.md)
**Input**: spec y checklist de 006 (con las decisiones de clarify del 2026-10-14), `docs/features.md`, constitution v0.2.1, plan, modelo de datos y contratos de 001 y 005, contrato compartido, OpenAPI y código de APIAdmin.

**Alcance de este plan**: diseño técnico. No genera `tasks.md` ni código; no modifica APIAdmin ni los documentos de otras features (excepto una alineación mínima de la redacción de DG-1 en la spec de 006 y el registro del plan en `docs/features.md`).

## Summary

Pantalla `/administradores` para el SUPERADMIN: lista de cuentas, detalle, creación (siempre `Admin`), edición de email y estado, restablecimiento de contraseña como acción separada y eliminación con confirmación. Se apoya en 001 (sesión, generación, cliente, guard de rol, layout, componentes) y en los módulos compartidos de 005 (cliente de escritura, normalización de errores sin secretos, `PasswordField`, política de email, reglas de contraseña, reducer de operación). Estado en memoria dentro de la página (sin estado global, sin cachés, sin persistencia), una sola ruta y paneles internos (sin `username` en la URL).
Tres ideas de diseño: (1) **el servidor confirma, el panel no supone** — éxito solo tras 2xx válido de la misma cuenta, y red/5xx/cuerpo inválido = *resultado no confirmado*, sin reintento automático; (2) **el borrador no es el dato confirmado** — `PATCH` con solo campos modificados, nunca `null` ni `""`, `is_active:false` incluido, y el restablecimiento con solo `password`; (3) **las advertencias no prometen lo que el backend no hace** — desactivar, eliminar o restablecer no revoca tokens (PE-2). Sin dependencias nuevas.

## Fuentes revisadas

Spec y checklist de 006; `docs/features.md`; constitution v0.2.1 (Principios I, II, III, IV, VI, VII, VIII); de 001: `spec.md` (FR-016 a FR-019c, FR-021, FR-027, FR-028), `data-model.md` §1–§6, `contracts/ui-routes.md`; de 005: `spec.md`, `plan.md`, `data-model.md`, `contracts/shared-changes.md`, `tasks.md` (T008–T013, T017, T029–T040); `docs/contrato-apiadmin.md` (§3.2, §4, §10, §13, §15) y `docs/openapi-apiadmin.json` (`CreateAdminRequest`, `UpdateAdminRequest`, `AdminResponse`); `APIAdmin/FastApi/service/app/{routers/admin_router.py, repositories/admin_repository.py, services/auth_service.py, main.py, config.py, requirements.txt}` y los archivos de entorno (solo la clave `CORS_ALLOW_ORIGINS`).
La feature activa (`.specify/feature.json`) es `specs/006-gestion-admins`; no se tocó 005 ni su `tasks.md`. No existe `.specify/extensions.yml`. **Código actual de `FrontAdmin/`**: sin SPA; `prototypes/legacy/` es un prototipo contra `APIAdmin/Api`, no reutilizable. Estado verificado en `research.md` R0.

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 18 — heredado de 001.
**Primary Dependencies**: las de 001/005 (Vite, React Router). **Ninguna nueva.** Sin bibliotecas de formularios, validación, tablas, diálogos ni caché de consultas.
**Storage**: ninguno propio. Lista, detalle, borradores y contraseñas solo en memoria; `sessionStorage` solo guarda la credencial y `username`/`rol` de 001. La lista de cuentas **no** se persiste.
**Testing**: Vitest + RTL + user-event + MSW + vitest-axe (bajo G-TEST de 001); integración contra APIAdmin real separada (`tests/integration-real/`), con bandera, cuentas descartables y limpieza solo de las propias.
**Target Platform**: navegadores modernos; 320 px a escritorio.
**Project Type**: SPA consumidora de APIAdmin.
**Performance Goals**: 1 solicitud de lista al abrir, 1 de detalle al abrir una cuenta, 1 por mutación, 1 reconsulta de lista tras una mutación confirmada; sin polling ni reintentos automáticos. La lista completa se pide de una vez (la API no pagina).
**Constraints**: solo SUPERADMIN; solo cuentas `Admin` operables; solo `email`, `is_active` y contraseña editables; sin rol ni `username` editables; sin hashes ni tokens; sin revocación inventada; mensajes fijos propios; sin rastros de secretos; operaciones administrativas contra la API actual (no dependen del ETL de 12 h).
**Scale/Scope**: 1 pantalla, 6 operaciones (GA1 a GA6), 3 formularios y 2 diálogos.

## Constitution Check

Referencia: constitution v0.2.1 (borrador, no ratificada).

### Antes del diseño

| Principio | Evaluación |
|---|---|
| I Frontend consumidor | Cumple: solo HTTP a APIAdmin; sin lógica de negocio (las reglas de contraseña/email/username son las del contrato o validaciones de entrada documentadas) |
| II Responsabilidades | Cumple: PE-1 a PE-4, PG-1 a PG-3 y P1 son de APIAdmin y solo se registran; cliente, errores y sesión centralizados en 001 |
| III Autenticación | **Condiciona**: contraseñas sin persistencia ni rastros; el hash solo en backend; depende de DG-1/DG-2 en 001/005 |
| IV Roles y gestión | Cumple: solo SUPERADMIN; crea siempre `Admin`; SUPERADMIN no editable, restablecible ni eliminable; `me` reservado; eliminar pide confirmación; "recuperación de contraseña" sigue fuera, y el restablecimiento por SUPERADMIN está acordado con spec y contrato (Q-1) |
| V Integridad de analíticas | No aplica (sin analíticas) |
| VI Datos sincronizados y sin conexión | Cumple: gestión requiere conexión; datos solo en memoria; "Actualizar" reconsulta; no depende del ETL |
| VII Diseño y accesibilidad | Cumple a nivel de diseño; verificación pendiente |
| VIII Verificación y Spec-Kit | **Condiciona**: G-TEST sin cerrar; DG-1 a DG-7 sin aplicar; evidencia real pendiente (P1 con tres métodos, autorización, PE-4) |

### Después del diseño

| Principio | Resultado | Evidencia en el diseño |
|---|---|---|
| I | Cumple | sin lógica de negocio; validaciones de entrada = contrato (3..100, 8..128, ≤255) más reglas del panel documentadas (R6, R7) |
| II | Cumple | dependencias externas solo registradas (`contracts/shared-changes.md`); sin otro cliente, guard ni almacén de sesión; política de email y reglas de contraseña **importadas**, no copiadas |
| III | **Cumple para el alcance cerrado** | secretos solo en el componente; `ApiError` sin cuerpo; `preventDefault`; `no-console` (DG-6); limpieza por matriz (data-model §9); restablecimiento sin verificación por login (R11); sin promesas de revocación |
| IV | Cumple | `accountAccess` impide acciones sobre SUPERADMIN y cuentas no direccionables; el rol no viaja; el backend sigue siendo la autoridad (R3) |
| V | No aplica | — |
| VI | Cumple | memoria solamente; sin caché; resultado incierto no se presenta como éxito ni como fracaso (R13) |
| VII | Cumple a nivel de diseño | tarjetas desde 320 px, foco, diálogos accesibles, estados con texto (R14, R16, `contracts/admins-ui.md`) |
| VIII | **Excepciones documentadas** | G-TEST pendiente; DG-1 a DG-7 sin aplicar; evidencia real pendiente (P1, autorización SC-013, PE-4, PE-2); P6/D5 y PE-1 **bloquean producción**; `tasks.md` no generado |

Sin violaciones nuevas. Estado global: **cumple para el alcance cerrado**; sin decisiones de producto abiertas que bloqueen (ver "Puntos abiertos").

## Decisiones técnicas (resumen; detalle en research.md)

| Id | Decisión | Ref. | Estado |
|---|---|---|---|
| D-1 | Una ruta (`/administradores`) con paneles internos en memoria; sin subrutas ni `username` en la URL; sin otro guard | R1 | Diseño (DG-3) |
| D-2 | Cliente único ampliado: `requestProtectedMutation` con `POST`/`PATCH`/`DELETE`, cuerpo opcional, sin reintentos; `forbidden: "caller"` en todas las llamadas de 006 | R2 | Requiere DG-1; diferencia con la redacción de DG-1 (PT-2) |
| D-3 | Errores normalizados sin `input`/`msg`/cuerpo; tablas de mensaje por operación y código; 403 según objetivo | R3 | Requiere DG-2 (005 SP-4) |
| D-4 | Estado de la pantalla: reducer en memoria con `key` de identidad; lista con `requestId` y `epoch`; un estado por operación y por cuenta; única exclusión: segunda mutación sobre la misma cuenta | R4 | Diseño |
| D-5 | `AdminAccount` validada desde `unknown` (sin `created_by`/`created_at`); `accountAccess`: `manageable`/`protected`/`unmanageable` (FR-041, PT-1) | R5 | Cerrado (FR-041); PT-1 por confirmar |
| D-6 | `validateUsername` (3..100, sin `/ ? # %`, no `me`); sin transformar; `accountPath` único con `encodeURIComponent` | R6 | **Aprobado (DP-3 acotada)**; DP-3b sin aprobar |
| D-7 | Email: política de 005 importada; `buildPatch` solo con campos modificados; nunca `null`/`""`; `is_active:false` se envía | R7 | **Cerrado** (clarify) |
| D-8 | Contraseñas: reglas de 005 (8..128 puntos de código, confirmación local); sin truncar; límite de bytes de bcrypt solo se verifica (PE-4) | R8 | Cerrado; PE-4 condicional |
| D-9 | Creación: cuerpo sin rol; éxito solo con 201 `Admin` del mismo `username`; 409 → "usuario o email pueden estar en uso" y "Comprobar usuario" solo del `username` | R9 | **Cerrado** (clarify) |
| D-10 | Edición con aviso de desactivación previo (sin diálogo extra); concurrencia: última escritura gana, sin control de versión | R10 | Aviso cerrado; DP-6b sin aprobar |
| D-11 | Restablecimiento: diálogo separado, solo `{password}`, advertencia previa, sin "Comprobar" ni login de verificación | R11 | **Cerrado (Q-1)** |
| D-12 | Eliminación: `alertdialog`, identifica la cuenta, definitiva, advertencia de sesiones; foco inicial en "Cancelar" | R12 | Contenido cerrado; foco = DP-2 sin aprobar |
| D-13 | Resultado incierto: red/5xx/cuerpo inválido; "Comprobar" por lectura (crear/editar/eliminar) con la salvedad "estado en este momento"; sin comprobación para contraseña | R13 | Cerrado salvo DP-5 (sin aprobar) |
| D-14 | Sesión: descarte por identidad/`opId`; mutación en vuelo no se aborta al desmontar; abortar nunca es evidencia de no aplicado | R14 | Diseño |
| D-15 | Secretos solo en memoria del componente; matriz de limpieza; sin consola, almacenamiento ni URL | R15 | Diseño |
| D-16 | Verificación en dos niveles; cuentas descartables, bandera explícita, limpieza solo de las propias | R17 | Diseño |

## Alcance disponible y condicionado

| Parte | Estado | Condicionado por |
|---|---|---|
| Acceso, lista, detalle, estados, errores | **Cerrada** en diseño | DG-1, DG-2, DG-3 |
| Creación, validación, 409 y "Comprobar usuario" | **Cerrada** (DP-3b y DP-4b con valor por defecto) | DG-1, DG-2, DG-4, DG-5, DG-7 |
| Edición, desactivación y avisos | **Cerrada** (DP-6b por defecto) | DG-1, DG-2, DG-5 |
| Restablecimiento de contraseña | **Cerrada (Q-1)** | DG-1, DG-2, DG-4, DG-7; PE-1, PE-2, PE-4 |
| Eliminación | **Cerrada** (DP-2 por defecto) | DG-1, DG-2 |
| Resultados inciertos y "Comprobar" | **Cerrada** (DP-5 por defecto) | — |
| Integración real en navegador | **Bloqueada** hasta configurar y verificar P1 | P1 |
| Producción | **Bloqueada** | P6/D5, PE-1 |

## Dependencias externas

Detalle completo (impacto, área responsable, qué avanza, qué bloquea, evidencia de cierre) en `contracts/shared-changes.md` §3.

| Id | Estado (2026-10-14, por lectura) | Condiciona |
|---|---|---|
| P1 | Middleware presente; origen sin configurar (`CORS_ALLOW_ORIGINS` vacío en todos los archivos de entorno); preflight sin verificar | **La integración real en navegador**; no las pruebas con mocks |
| P6/D5 | admin de `.env` sin condición de entorno | **Producción** |
| PE-1 | 422 de `POST`/`PATCH` con `input`; el cliente lo descarta, pero **ocultarlo no corrige la exposición** | **Producción** |
| PE-2 | sin revocación; desactivar/eliminar/restablecer no cierran sesiones | limitación documentada; advertencia previa; RP-01 |
| PE-3 | cuenta inactiva conserva acceso con tokens emitidos | limitación documentada |
| PE-4 | bcrypt 72 bytes vs 128 caracteres; no verificado | informativo; clarify si hay truncamiento silencioso |
| PG-1 a PG-3 | sin formato de `username`; 409 ambiguo; `null` y carrera en `PATCH` | no bloquean; mitigados en el panel; pendientes de APIAdmin |
| Autorización | observada por lectura; sin prueba real | **La integración real**/SC-013 |

Nada se declara resuelto por pruebas con mocks.

## Cambios compartidos necesarios

Ver `contracts/shared-changes.md`: **DG-1** ampliar `requestProtectedMutation` a `POST`/`PATCH`/`DELETE` (001/005); **DG-2** sin cambio adicional (005 SP-4, solo verificar `field`/`conflict`); **DG-3** activar menú "Administradores" y contenido de ruta (001); **DG-4** sin cambio adicional (005 SP-5; verificar `aria-describedby`); **DG-5** importar `email-policy` de 005 (sin copiar); **DG-6** extender `no-console` a `src/admins/**`; **DG-7** exponer por separado `validateNewPassword`/`confirmationMatches` y `operation.ts` de 005. Adiciones: **PT-1** (`me` no gestionable) y **PT-2** (`forbidden: "caller"`). Sus documentos no se modificaron. Ninguno en 002, 003 ni 004.

## Puntos abiertos

- **Decisiones de producto que bloquean el plan**: ninguna. Cerradas el 2026-10-14: Q-1, DP-3 (acotada), email/`PATCH`, 409, avisos de sesión, permisos/errores, dependencias, integración.
- **Propuestas sin aprobar, con valor por defecto conservador ya aplicado en el diseño** (no bloquean `tasks`): **DP-1** (solo usuario, email, rol, estado), **DP-2** (foco inicial en "Cancelar", sin escribir el usuario), **DP-3b** (no rechazar espacios, control ni `\`; se codifican), **DP-4b** (email opcional al crear), **DP-5** ("Comprobar" para crear/editar/eliminar inciertos), **DP-6b** (sin diálogo extra al desactivar).
- **Confirmaciones técnicas menores**: **PT-1** (`me` no gestionable); cambiar de cuenta con un borrador sin guardar lo descarta sin advertencia (comportamiento por defecto, sin requisito nuevo).
- **Condicional (PE-4)**: si la integración real confirma truncamiento silencioso a 72 bytes, llevar a clarify si el panel avisa o limita en bytes; no se asume.
- **Redacción**: los textos de `contracts/admins-ui.md` son propuestas; se confirman en la revisión de textos.
- **Documentos desactualizados fuera de alcance**: `docs/contrato-apiadmin.md` §13 (P1 "sin CORSMiddleware") y 001 `spec.md`; "004 (antes 005/006)" y "reservada para 004 (antes 006)" en 001/002.

## Verificación y trazabilidad

| Requisitos de la spec | Decisión | Verificación (A = mocks; B = real) |
|---|---|---|
| FR-001–FR-004, SC-001, SC-002 (acceso, reutilización, operaciones, 005 intacta) | D-1, D-5 | A: RTL de ruta por rol (Admin → denegado y **0** solicitudes), menú solo SUPERADMIN, ausencia de acciones sobre SUPERADMIN, sin control de rol, perfil propio de 005 sin cambios. B-2 |
| FR-005–FR-009 (lista, filas, detalle, validación de respuestas) | D-3, D-4, D-5 | A: MSW — éxito, red/5xx, respuesta inválida (rol, booleano, duplicado), solo cuatro datos visibles, 404 de detalle |
| FR-010–FR-014, SC-003, SC-004 (creación y 409) | D-6, D-7, D-8, D-9 | A: unit `validateUsername`/`buildCreateBody` (propiedad: sin `role`/`null`/`""`), `password-rules`, RTL del formulario; MSW 201/409/422; "Comprobar usuario" sin repetir `POST`. B-3, B-4 |
| FR-015–FR-020 (edición y desactivación) | D-7, D-10 | A: unit `buildPatch` (solo cambios; `is_active:false`; email no vaciable); RTL del aviso previo; 409/404/403. B-3 |
| FR-021–FR-023, SC-006 (eliminación) | D-12 | A: RTL del diálogo (foco, Escape, retorno, cero `DELETE` al cancelar); 200/404/403; texto sin afirmar cierre de sesión. B-3 |
| FR-024–FR-026, SC-010 (secretos y limpieza) | D-15 | A: espías de `console`/almacenamientos/`history`; `ApiError` sin cuerpo; `input` simulado nunca visible; matriz de limpieza; lint. B-5 (sin imprimir valores) |
| FR-027, SC-007 (operaciones independientes y sin duplicados) | D-4 | A: RTL — doble envío (clic y Enter), mutaciones simultáneas sobre cuentas distintas, segunda mutación sobre la misma cuenta bloqueada |
| FR-028, FR-030, SC-009 (sesión y respuestas tardías) | D-4, D-14 | A: MSW — 20 operaciones intercaladas con logout/login; 401 durante mutación (cierre único, sin éxito ni incierto); cambio de `adminId`; mutación al salir de la pantalla |
| FR-029, SC-008 (resultado incierto) | D-13 | A: red/5xx/2xx inválido en las cuatro mutaciones → "no confirmado", sin reintento; "Comprobar" con las interpretaciones definidas; B-7 |
| FR-031 (memoria, "Actualizar") | D-4 | A: lista previa conservada con aviso ante fallo; nada en almacenamientos |
| FR-032–FR-034, SC-011, SC-012 (diseño, accesibilidad, textos) | D-15 | A: axe, manual 320/768/1280, teclado; búsqueda de términos internos, de texto del servidor y de lenguaje de revocación; sin acciones masivas |
| FR-035–FR-040, SC-003, SC-005 (restablecimiento) | D-11 | A: RTL — acción separada, sin SUPERADMIN, confirmación local, advertencia previa, cuerpo solo `{password}`, éxito sin mostrar la contraseña, incierto sin "Comprobar" ni login; B-3, B-6 |
| FR-041, SC-014 (cuentas no gestionables) | D-5 | A: cuentas con `/ ? # %` y `me` → sin acciones ni solicitudes; lista intacta; 404/422 inesperado "No se pudo operar con esta cuenta". B-4 |
| SC-005 (éxito solo tras confirmación; lista actualizada) | D-4 | A: MSW — sin éxito anticipado; `epoch` (una lista solapada no pisa); reconsulta fallida no cambia el mensaje |
| SC-013 (permisos reales), contrato real (códigos, CORS de 3 métodos, token, bcrypt) | D-16 | **B (integración real)** con bandera, cuentas descartables por `runId` y limpieza solo de las propias: no la sustituyen los mocks; sin credenciales en documentos, logs ni resultados |

Las pruebas con mocks y la integración real están separadas; las primeras no prueban códigos reales de error, el preflight de `POST`/`PATCH`/`DELETE`, la autorización del backend ni el comportamiento del token. La aceptación de permisos **no exige 403 uniforme**: exige que no se lea información restringida ni se ejecute una mutación (puede aparecer 422 antes).

## Project Structure

### Documentación (esta feature)

```text
specs/006-gestion-admins/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── checklists/requirements.md
└── contracts/ admins-api.md · admins-ui.md · shared-changes.md
```

### Código previsto (nombres a ajustar al árbol final de 001/005; no se crea nada ahora)

```text
src/pages/AdminsPage.tsx             # ruta /administradores: composición, key de identidad, región de estado
src/admins/
├── api.ts                           # listAccounts / getAccount / createAccount / patchAccount / deleteAccount sobre el cliente de 001
├── adapters.ts                      # AdminResponse → AdminAccount (reutiliza el adaptador de 001); validación de éxitos
├── account-rules.ts                 # accountAccess, validateUsername, accountPath, buildCreateBody, buildPatch, buildReset
├── state.ts                         # reducer de lista, panel y operaciones; listEpoch (usa operation.ts de 005)
├── error-messages.ts · copy.ts      # tablas código → texto en español (por operación)
├── useAccountsList.ts · useAccountPanel.ts · useCreateAccount.ts · useEditAccount.ts · useResetPassword.ts · useDeleteAccount.ts · useVerify.ts
└── components/ AccountList.tsx · AccountCard.tsx · CreateAccountForm.tsx · AccountPanel.tsx · EditAccountForm.tsx
              · ResetPasswordDialog.tsx · DeleteAccountDialog.tsx
tests/ (unit, msw, integration, integration-real, a11y)
```

**Structure Decision**: módulo `src/admins/` y una página; reutiliza `src/api/*`, `src/session/*`, `src/routes/*`, `src/app/*`, `src/components/form/*` de 001 y `src/profile/{operation,email-policy,password-rules}.ts` de 005. Sin estado global nuevo. Si 001 no ofrece un diálogo accesible, se agrega un componente mínimo en `src/components/` (R19).

## Complexity Tracking

| Elemento | Motivo | Alternativa más simple descartada |
|---|---|---|
| `listEpoch` y `requestId` | que una lista solapada no pise una mutación confirmada (FR-028) | aplicar siempre la última respuesta que llegue |
| `OpIdentity` y snapshot por referencia | descartar respuestas de otra sesión/administrador sin depender del aborto | confiar solo en el aborto (una respuesta puede llegar antes) |
| Estado de operación por cuenta | no bloquear a otras cuentas (FR-027) | un único estado de "ocupado" para toda la pantalla |
| `accountAccess` (tres tipos) | un único punto que impide rutas con usernames no direccionables y acciones sobre el SUPERADMIN | comprobar rol y caracteres en cada componente |

Ninguna violación de la constitution que justificar.
