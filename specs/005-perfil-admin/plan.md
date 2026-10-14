# Implementation Plan: Perfil del Administrador

**Branch**: `005-perfil-admin` | **Date**: 2026-10-14 | **Spec**: [spec.md](spec.md)
**Input**: spec y checklist de 005 (con las decisiones de clarify del 2026-10-14 registradas en la spec), `docs/features.md`, constitution v0.2.1, plan, modelo de sesión y contratos de 001 y 002 (integración con sesión), contrato compartido, OpenAPI y código de APIAdmin.

**Alcance de este plan**: diseño técnico. No genera `tasks.md` ni código; no modifica APIAdmin ni artefactos de otros features. La gestión de otras cuentas es 006.

## Summary

Pantalla "Mi perfil" con tres capacidades para `Admin` y `SUPERADMIN`: consultar el perfil propio, modificar el email y cambiar la contraseña. Se apoya en 001 (sesión, generación, cliente, perfil compartido, rutas, layout, componentes de formulario) sin crear otro almacén de sesión ni una segunda copia
del perfil. El perfil confirmado es el compartido de 001; la pantalla solo conserva el estado de carga, los borradores y el estado de cada operación. Las contraseñas viven únicamente en el estado de su componente y se vacían al completar o abandonar. Los `PATCH` no se reintentan ni se cancelan por desmontar,
y una falla de red o de servidor se informa como **resultado no confirmado**, nunca como "no se aplicó". Sin dependencias nuevas. **Decisiones de clarify cerradas el 2026-10-14**: tras un cambio de contraseña confirmado se hace un **cierre local** de la pestaña (no una revocación) con el aviso "Cambiaste tu contraseña. Ingresá nuevamente" (Q-1 = B), y el email es obligatorio, se recorta en los extremos y se valida con un formato básico (Q-2).

## Fuentes revisadas

Spec y checklist de 005; `docs/features.md` (seis features); `docs/contrato-apiadmin.md` (§3, §10, §13, §15) y `docs/openapi-apiadmin.json` (`UpdateMeRequest`, `ChangePasswordRequest`, `AdminResponse`); `APIAdmin/FastApi/service/app/{routers/admin_router.py, repositories/admin_repository.py, core/security.py, services/auth_service.py, main.py, requirements.txt}`
y `ETL_Admin/Analitycs/tablaGeneralAdmin.sql` (`admin_users`); de 001: `spec.md`, `plan.md`, `research.md`, `data-model.md` (§1–§6), `contracts/ui-routes.md`, `tasks.md` (estructura de archivos) y de 002 `contracts/session-integration.md`. La feature activa (`.specify/feature.json`) es `specs/005-perfil-admin`;
no existe `.specify/extensions.yml`. `FrontAdmin/` no tiene código de SPA: lo de 001 es diseño (nombres de hooks y de operaciones de actualización **no definidos** en 001: se registran como cambios mínimos).

## Technical Context

**Language/Version**: TypeScript 5 (strict), React 18 — heredado de 001; versiones efectivas las fija el `package.json` de 001.
**Primary Dependencies**: las de 001 (Vite, React Router). **Ninguna nueva.** Sin biblioteca de formularios, validación ni caché de consultas (los secretos no deben pasar por cachés); estado con `useReducer` local.
**Storage**: ninguno propio. Perfil y borradores solo en memoria; `sessionStorage` solo guarda la credencial y `username`/`rol` (001). Ni el email ni las contraseñas se persisten.
**Testing**: Vitest + RTL + user-event + MSW + vitest-axe (bajo G-TEST de 001); integración contra APIAdmin real separada, con cuentas descartables y bandera explícita.
**Target Platform**: navegadores modernos; 320 px a escritorio.
**Project Type**: SPA consumidora de APIAdmin (sin backend propio).
**Performance Goals**: 1 solicitud al abrir (`GET /me`); una solicitud por operación de escritura; sin polling ni reintentos automáticos.
**Constraints**: solo cuenta propia; solo `email` y contraseña; sin hashes; sin revocación ni refresh inventados (el cierre tras cambiar la contraseña es local); email obligatorio, recortado y con formato básico; contraseñas sin recortar ni truncar; mensajes fijos sin texto del servidor; sin rastros de secretos (consola, logs, URL, almacenamiento, `ApiError`).
**Scale/Scope**: 1 pantalla, 3 operaciones, 2 formularios.

## Constitution Check

Referencia: constitution v0.2.1 (borrador, no ratificada).

### Antes del diseño

| Principio | Evaluación |
|---|---|
| I Frontend consumidor | Cumple: sin lógica de negocio; reglas de contraseña/email solo las del contrato |
| II Responsabilidades | Cumple: PE-1 a PE-4 son de APIAdmin y solo se registran |
| III Autenticación | **Condiciona**: contraseñas sin persistencia ni rastros; hashes solo en backend; depende de DEP-3/DEP-4 en 001 |
| IV Roles | Cumple: Admin y SUPERADMIN por igual; sin acciones sobre otras cuentas |
| V Integridad de analíticas | No aplica |
| VI Datos sincronizados | No aplica (sin analíticas); sin conexión no hay cambios ni cola |
| VII Diseño y accesibilidad | Cumple a nivel de diseño; verificación pendiente |
| VIII Verificación y Spec-Kit | **Condiciona**: G-TEST de 001 sin cerrar; evidencia real pendiente (P1 incluido `PATCH`) |

### Después del diseño

| Principio | Resultado | Evidencia en el diseño |
|---|---|---|
| I | Cumple | validaciones del cliente = las del contrato (8..128, ≤255); nada se infiere ni se recalcula (R7, R8) |
| II | Cumple | dependencias externas solo registradas (`shared-changes.md`) |
| III | **Cumple para el alcance cerrado** | secretos solo en el componente, `ApiError` sin cuerpo, `preventDefault`, `no-console`, limpieza por matriz (R9, data-model §9); 403 de contraseña sin efectos globales (R6); cierre local sin prometer revocación (R8) |
| IV | Cumple | sin rutas de otras cuentas; `username` nunca viaja |
| V, VI | No aplican | — |
| VII | Cumple a nivel de diseño | formularios con etiquetas, errores asociados y estados anunciados (R11, `profile-ui.md`) |
| VIII | **Excepciones documentadas** | G-TEST pendiente; DEP-1 a DEP-6 sin aplicar en 001; evidencia real pendiente (P1 con `PATCH`, cuentas de prueba, límite de bytes de bcrypt); PE-1 **bloquea producción**; `tasks.md` no generado |

Sin violaciones nuevas. Estado global: **cumple para el alcance cerrado**; no hay decisiones de producto abiertas (condicional: límite de bytes de bcrypt).

## Decisiones técnicas (resumen; detalle en research.md)

| Id | Decisión | Ref. | Estado |
|---|---|---|---|
| D-1 | El perfil confirmado es el compartido de 001; la pantalla no guarda otra copia; `applyProfile` con guarda de generación y `adminId` (SP-2) | R3 | Diseño |
| D-2 | Consulta del perfil al abrir; una consulta vigente; época del perfil para que ninguna consulta solape y sobrescriba un `PATCH` | R4 | **Confirmado (DP-2)** |
| D-3 | `OpIdentity` por operación; snapshot leído de una referencia; `key` de identidad; los `PATCH` no se cancelan al desmontar | R5 | Diseño |
| D-4 | Cliente con escritura (`PATCH`) y `forbidden: "caller"`; errores normalizados sin `input`/`msg`/cuerpo | R6 | Requiere SP-3/SP-4 en 001 |
| D-5 | Email: borrador separado del confirmado, éxito solo tras 200 válido, "Verificar" ante incertidumbre (reconsulta `/me`; no repite el `PATCH` ni toca el borrador) | R7 | **Confirmado (DP-3)** |
| D-6 | Email: `email-policy` — recorte de extremos, no vacío, formato básico, ≤ 255; nunca `null` ni `""`; el email no se puede quitar | R7 | **Cerrado (Q-2)** |
| D-7 | Contraseña: estado local, validación 8..128 por puntos de código, confirmación solo local, errores por mapa fijo, sin reintento automático | R8 | Diseño |
| D-8 | Contraseña: éxito confirmado → cierre local de la pestaña con aviso (no revocación); sin confirmación → sin éxito, sin cierre, sin reintento | R8 | **Cerrado (Q-1 = B)**; requiere SP-6 |
| D-9 | Secretos: sin almacenamiento, sin cachés, sin `console`, `preventDefault`, limpieza por matriz | R9 | Diseño |
| D-10 | Resultado incierto: red/5xx/200 inválido = "no confirmado", con textos distintos para conexión y servidor | R10 | Confirmado por la spec |
| D-11 | Ruta `/perfil` y entrada de menú activa | R13 | **Confirmado (DP-1)**; pendiente de aplicar en 001 |
| D-12 | Verificación en dos niveles; cuentas descartables y bandera explícita | R12 | Diseño |

## Alcance disponible y condicionado

| Parte | Estado | Condición |
|---|---|---|
| Consulta del perfil, estados y errores de sesión | **Cerrada** en diseño | DEP-1 a DEP-4 en 001 |
| Formulario de email — estructura, estados, errores, éxito, incierto | **Cerrada** | SP-2, SP-3, SP-4 |
| Formulario de email — recorte, no vacío y formato básico | **Cerrada (Q-2)** | SP-2, SP-3, SP-4 |
| Formulario de contraseña — validación, errores, secretos, limpieza, incierto | **Cerrada** | SP-3, SP-4, SP-5 |
| Contraseña — cierre local tras el éxito | **Cerrada (Q-1 = B)** | SP-6 en 001 |

## Dependencias externas

| Id | Estado (por lectura) | Condiciona |
|---|---|---|
| P1 CORS | sin origen configurado; falta el preflight de `PATCH` | integración en navegador (**pendiente hasta verificar también `PATCH` contra la instancia real**) |
| PE-1 | el 422 de contraseña devuelve `input` (documentado en el contrato §10) | **bloquea producción**; el cliente lo descarta y no lo registra, pero ocultarlo en la interfaz no corrige la exposición del backend |
| PE-2 | token sin revocación ni versión de credencial | RP-01; limitación documentada junto al cierre local |
| PE-3 | cuenta inactiva edita email; 403 ambiguo | claridad de errores; condiciones de producción ya acordadas |
| PE-4 | bcrypt considera 72 **bytes** (no verificado en ejecución) | informativo; se verifica en bytes en la integración real; sin truncar ni reglas nuevas a la actual |
| P6/D5 | admin de `.env` solo en dev/QA | los 400 de estas operaciones; condición de producción conservada |

Responsables y cambios requeridos en `contracts/shared-changes.md`. Nada se declara resuelto por pruebas con mocks.

## Cambios compartidos necesarios

Ver `contracts/shared-changes.md`: SP-1 a SP-7 en 001 (ruta `/perfil`, perfil actualizable con `applyProfile`, escritura del cliente con `forbidden: "caller"`, normalización sin secretos, `PasswordField` reutilizable, cierre local con aviso `passwordChanged`, lint). Son requisitos de 001: sus documentos no se modificaron en esta tarea. Ninguno en 002, 003 ni 004.

## Puntos abiertos

- **Decisiones de producto**: ninguna abierta. Cerradas el 2026-10-14: Q-1 = B, Q-2, DP-1 a DP-4 (con sus precisiones; "Cuenta creada" retirada de los campos visibles) y A-3 (sin advertencia al abandonar con un email sin guardar).
- **Condicional**: si la verificación real del límite de 72 bytes de bcrypt (PE-4) confirma un truncamiento silencioso, se llevará a clarify si el panel debe avisar o limitar la nueva contraseña en bytes; no se asume.
- **Redacción**: los textos propuestos (incierto de contraseña y otros) se confirman en la revisión de textos.

## Verificación y trazabilidad

| Requisito de la spec | Decisión | Verificación |
|---|---|---|
| FR-001, FR-002, FR-004 (acceso, reutilización, operaciones) | D-1, D-11 | RTL de ruta `/perfil` y roles; revisión de que solo hay 3 operaciones y sin `username`/`admin_id` |
| FR-005–FR-010, SC-001, SC-002 (consulta, campos, estados) | D-1, D-2 | MSW: perfil, `email: null`, red/5xx, 401/404/rol desconocido/inactivo; solo usuario, email y rol visibles; sin control de edición en usuario y rol |
| FR-010 (consulta vs edición) | D-2 | reducer + MSW: fallo de refresco no degrada; refresco y "Verificar" no pisan el borrador |
| FR-011–FR-015, SC-003, SC-004 (email) | D-5, D-6 | unit `email-policy` (recorte, vacío, formato básico, 255; nunca `null` ni `""`; sin minúsculas ni cambio de espacios internos); MSW: éxito solo con 200 válido, 409, 422, 400, cuerpo solo `email` |
| FR-014 (perfil compartido) | D-1 | integración: `applyProfile` con identidad vigente; descarte con identidad distinta; sin persistir email |
| FR-016–FR-022, SC-005, SC-006, SC-013 (contraseña) | D-4, D-7, D-8 | unit `password-rules`; MSW: 403 sin cierre ni manejo global, 422 texto/lista, 400, doble envío, sin reintento automático; éxito → cierre local con aviso, almacenamiento de la pestaña limpio y sin lenguaje de revocación; sin confirmación → sin éxito ni cierre |
| FR-023–FR-026, SC-009 (secretos y limpieza) | D-9 | espías de consola/almacenamientos/`history`; `ApiError` sin cuerpo; matriz de limpieza; `input` simulado nunca visible |
| FR-027, SC-010 (formularios independientes) | D-3 | RTL: error cruzado y operaciones simultáneas |
| FR-028–FR-031, SC-007, SC-008 (sesión, tardías, incierto) | D-3, D-10 | MSW: 20 operaciones intercaladas con logout/login; cambio de `adminId`; `PATCH` en vuelo al salir (email: actualiza sin mensajes; contraseña con 200 válido: cierre local); red/5xx/200 inválido → "no confirmado"; "Verificar" solo reconsulta `/me` |
| FR-032–FR-034, SC-011, SC-012 (diseño, textos) | D-9 | axe, manual 320/768/1280, teclado; búsqueda de términos internos y de texto del servidor |
| Contrato real (códigos, CORS de `PATCH`, token, límite de bytes de bcrypt) | D-12 | **integración real** con habilitación explícita y cuentas descartables identificadas por corrida, con limpieza solo de las propias (quickstart B): no la sustituyen los mocks; sin credenciales en documentos, logs ni resultados |

Pruebas con mocks e integración contra APIAdmin real están separadas; las primeras no prueban códigos de error reales, el preflight de `PATCH` ni el comportamiento del token.

## Project Structure

### Documentación (esta feature)

```text
specs/005-perfil-admin/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── checklists/requirements.md
└── contracts/ profile-api.md · profile-ui.md · shared-changes.md
```

### Código previsto (nombres a ajustar al árbol final de 001; no se crea nada ahora)

```text
src/pages/ProfilePage.tsx            # ruta /perfil: carga, época, composición (key por identidad)
src/profile/
├── api.ts                           # fetchProfile / updateEmail / changePassword sobre el cliente de 001
├── adapters.ts                      # validación de respuestas (reutiliza el adaptador de AdminResponse de 001)
├── operation.ts                     # reducer común de operación, OpIdentity, descarte
├── email-policy.ts                  # trim / validate (no vacío, formato básico, ≤255) / toRequestValue
├── password-rules.ts                # validación local (puntos de código)
├── error-messages.ts · copy.ts      # mapa fijo kind+field+code → texto en español
├── useProfileLoad.ts · useEmailForm.ts · usePasswordForm.ts
└── components/ ProfileSummary.tsx · EmailForm.tsx · PasswordForm.tsx   (sobre components/form de 001)
tests/ (unit, msw, integration, integration-real, a11y)
```

**Structure Decision**: módulo `src/profile/` y una página; reutiliza `src/api/client.ts`, `src/session/*`, `src/components/form/*`, `src/app/destinations.ts` y `src/routes/*` de 001. Sin estado global nuevo.

## Complexity Tracking

| Elemento | Motivo | Alternativa más simple descartada |
|---|---|---|
| Época del perfil (`profileEpoch`) | evitar que una consulta solapada pise un `PATCH` confirmado | aplicar siempre la última respuesta que llegue (permite retroceso de datos) |
| `OpIdentity` y snapshot por referencia | descartar respuestas de otra sesión/administrador sin depender de cierres de React | confiar solo en el aborto (una respuesta puede llegar antes del aborto) |
| Módulo `email-policy` aislado | reglas de producto propias del panel (más estrictas que el backend) en un único punto verificable | repartir la validación entre el formulario y el envío |

Ninguna violación de la constitution que justificar.
