# Cambios compartidos y dependencias

**Feature**: `006-gestion-admins`. Ningún cambio se aplica en este paso: se registran para sus propietarios. `FrontAdmin/` no tiene código de la SPA (`package.json`, `src/`): 001 y 005 están **solo diseñados**, así que lo que sigue son cambios de diseño a incorporar al implementar esos módulos, **no** capacidades existentes. 006 no edita los documentos de 001 ni de 005.

## 1. Resolución de DG-1 a DG-6 (auditoría contra lo diseñado y el código)

| Id | ¿Requiere cambio? | Estado real | Qué se necesita exactamente | Archivos o contratos afectados | Propietario |
|---|---|---|---|---|---|
| **DG-1** Escritura del cliente | **Sí (ampliación)** | 001: `requestProtected` solo `GET` (data-model §6). 005 diseña `requestProtectedMutation` solo para `method: "PATCH"` (005 T008/T009). **No existe en código** | Ampliar **la misma** operación de escritura de 005 a `method: "POST" \| "PATCH" \| "DELETE"`, con `body?` opcional (sin `Content-Type` si no hay cuerpo) y la misma semántica (Bearer, zona, generación antes/después, aborto, 401 único, normalización, sin reintentos). 006 usa `forbidden: "caller"` en todas sus llamadas (research R2) | `src/api/client.ts`; 001 `data-model.md` §6; `tests/unit/api-client-mutation.test.ts` (005 T008) | 001 (con 005) |
| **DG-2** Errores sin secretos | **No adicional** (cubierto por 005 SP-4) | 005 SP-4/T006–T007: `NormalizedApiError` sin `input`/`msg`/`ctx`/cuerpo; `conflict`, `badRequest`; `fieldErrors[{field, code}]`; `textDetail` | Solo **verificar** en la auditoría que `field` es el último elemento de `loc` y que 409/404/403 se distinguen; 422 de `POST` y `PATCH` de gestión pasan por la misma normalización | `src/api/errors.ts` | 001 (con 005) |
| **DG-3** Menú y contenido de ruta | **Sí** | 001: ruta `/administradores` con "Próximamente"; entrada de menú no activable; `ui-routes.md` y `data-model.md` §5 dicen "004 (antes 006)" (desactualizado) | Activar la entrada **solo para SUPERADMIN** y reemplazar el elemento de la ruta por `AdminsPage`; **sin tocar** `RequireSession`/`RequireRole`/`/acceso-denegado`. Corregir en 001 la referencia "004 (antes 006)" → 006 | `src/app/destinations.ts`, `src/app/router.tsx`; 001 `contracts/ui-routes.md`, `data-model.md` §5, `spec.md` FR-027/FR-028 | 001 |
| **DG-4** `PasswordField` | **No adicional** (cubierto por 005 SP-5/T040) | 001 T024 lo diseña para el login; 005 lo amplía (mostrar/ocultar accesible, valor controlado, `autocomplete` configurable) | Reutilizar con `autocomplete="new-password"` y `aria-describedby` externo (para la advertencia). Si SP-5 no admite `aria-describedby`, es un ajuste menor del mismo componente | `src/components/form/PasswordField.tsx` | 001 (con 005) |
| **DG-5** Política de email | **Decisión de ubicación** (sin copiar) | 005 diseña `src/profile/email-policy.ts` (T029/T030): funciones puras | 006 **importa** `normalize`/`validate`/`toRequestValue`; no define otra política. Mover a un módulo común es opcional y solo cambia la ruta de importación; se registra en la auditoría | `src/profile/email-policy.ts` | 005 |
| **DG-6** Lint `no-console` | **Sí (alcance)** | 005 SP-7/T017: reglas para `src/profile/**` y `src/api/**` | Extender a `src/admins/**` con una comprobación que falle ante `console.*` | `eslint.config.js` | 001 (con 005) |
| **DG-7** *(nuevo del plan)* Módulos comunes de 005 | **Sí (separación mínima)** | 005 diseña `operation.ts` (T013) y `password-rules.ts` (T038) dentro de `src/profile/`; `password-rules` incluye reglas de la contraseña **actual** | Exponer por separado `validateNewPassword` (8..128 puntos de código) y `confirmationMatches` sin depender de la contraseña actual; `operation.ts` exportable (`OpIdentity`, reducer de operación). 006 los consume; si 006 se implementa antes, esas tareas de 005 son prerrequisito | `src/profile/{operation,password-rules}.ts` | 005 |

Prerrequisito de orden: **001 → 005 (fundamento: SP-3, SP-4, SP-5, SP-7, T013, T030, T038) → 006**. Una auditoría inicial de 006 verifica qué existe realmente y lo registra en `quickstart.md`.

### Adiciones técnicas propuestas por este plan (no cambian comportamiento acordado)

| Id | Propuesta | Motivo | Estado |
|---|---|---|---|
| **PT-1** | Tratar un `username` exactamente `me` como cuenta no gestionable (además de `/ ? # %`) | `/{username}` con `me` apunta al perfil propio (`/me`), no a otra cuenta | Pendiente de confirmar en la revisión de tareas; no bloquea (el caso no se puede crear por la API) |
| **PT-2** | `forbidden: "caller"` (no `"global"`) en las llamadas de 006 | FR-019/FR-022/FR-040 distinguen el 403 por objetivo SUPERADMIN | Diferencia con la redacción de DG-1 en la spec (alineada en este paso) |

## 2. Capacidades de 001/005 reutilizadas sin cambios

Estados de sesión, `generation`, `sessionAbortSignal`, `AuthenticatedSessionSnapshot` (001 data-model §1, §6); `RequireSession`, `RequireRole`, `/acceso-denegado`, layout, tokens visuales; `TextField`, `Button`, `Alert`; adaptador de `AdminResponse` (001 T012); 401 único, vencimiento, logout y descarte de generaciones antiguas (001 FR-016, FR-019c); `OpIdentity` y reducer de operación (005 T013).

## 3. Dependencias externas (solo se registran; no se modifica APIAdmin)

Verificado el 2026-10-14 por lectura; **ninguna está resuelta**.

| Id | Estado actual | Impacto | Área | Qué puede avanzar | Qué bloquea | Evidencia para cerrar |
|---|---|---|---|---|---|---|
| **P1** CORS | **Middleware presente; configuración de origen y verificación real pendientes.** `CORSMiddleware` se registra solo con `CORS_ALLOW_ORIGINS` no vacío; ningún archivo de entorno la define | Sin origen configurado, el navegador bloquea las llamadas del panel | APIAdmin / despliegue | Todo el desarrollo y las pruebas con mocks | **La integración real en navegador** (los tres métodos nuevos `POST`, `PATCH`, `DELETE`) | Preflight y petición reales desde el origen del panel a la instancia de pruebas para `GET`, `POST`, `PATCH`, `DELETE` (quickstart B-1) |
| **P6/D5** Admin de `.env` | Sin condición de entorno; también cae al `.env` si falla la base | Un acceso fijo fuera de la base; en gestión recibe 403 | APIAdmin | Desarrollo y QA | **Producción** | Admin de `.env` deshabilitado fuera de desarrollo/QA, verificado en la instancia de producción |
| **PE-1** 422 con contraseña | `detail` 422 de `POST`/`PATCH` incluye `input` (la contraseña enviada) | Exposición de contraseñas en la respuesta, trazas del navegador o intermediarios. **Descartarlo en la UI no lo corrige** | APIAdmin | Desarrollo; el cliente ya lo descarta | **Producción** | Respuestas 422 sin el valor de campos secretos, verificadas contra la API real (sin imprimir el valor) |
| **PE-2** Sin revocación | Token HMAC sin estado; desactivar, eliminar o restablecer no lo invalidan | La persona afectada conserva acceso a las analíticas hasta `exp` | APIAdmin | Todo (el panel advierte antes de cada operación) | Nada; limita las promesas del panel (RP-01) | Mecanismo de revocación o verificación de estado en cada solicitud; mientras tanto, prueba real que registre el comportamiento (quickstart B-6) |
| **PE-3** Cuenta inactiva | Conserva acceso con tokens ya emitidos; puede editar su email propio | Desactivar no corta el uso inmediato | APIAdmin | Todo | Nada | Verificar `is_active` en la autenticación |
| **PE-4** bcrypt 72 bytes | `bcrypt==4.2.0`; 72 bytes vs 128 caracteres; no verificado en ejecución | Una contraseña larga o multibyte puede quedar truncada sin aviso (creación y restablecimiento) | APIAdmin | Todo (el panel no trunca ni avisa) | Nada hoy; **clarify** si se confirma truncamiento | Pruebas reales con contraseñas de 72, 73 y 128 bytes (ASCII y multibyte) en cuentas de la corrida (quickstart B-5) |
| **PG-1** Formato de `username` | Sin validación; `/` no direccionable; `? # %` dependen del cliente | Cuentas creadas por otros clientes pueden ser no gestionables | APIAdmin | Todo (el panel rechaza al crear y muestra las preexistentes como no gestionables) | Nada | Validación de formato en el servidor; prueba real de cuentas con espacio, tilde y los caracteres rechazados creadas directamente por el arnés |
| **PG-2** 409 ambiguo | No indica `username` o email | El panel no puede decir cuál | APIAdmin | Todo | Nada | Mensajes diferenciados |
| **PG-3** `null` y carrera | `{"email": null}` borra el email; `is_active: null` y la carrera de eliminación producen 500 | El panel nunca envía `null`; un 500 es incierto | APIAdmin | Todo | Nada | Validación de `null` y manejo de resultado vacío |
| **Autorización** | Observada por lectura (`_require_superadmin`); **sin prueba real** | Sin evidencia de que un Admin, el admin de `.env` o un token de cuenta eliminada nunca lean ni muten | APIAdmin / QA | Todo con mocks | **La integración real** y la aceptación de SC-013 | Prueba real con cuentas descartables (quickstart B-2); las simuladas no la demuestran |

Contrato compartido (`docs/contrato-apiadmin.md` §13 y §15): P1 sigue describiendo "sin CORSMiddleware" (desactualizado) y PE-1 a PE-4, PG-1 a PG-3 no están registrados; se alinean cuando el equipo los acepte, fuera de este plan. Referencias "004 (antes 005/006)" en 001 y 002: desactualizadas.

## Aplicación de 006 — 2026-10-25

| Cambio | Estado / evidencia |
|---|---|
| DG-1 | Aplicado en src/api/client.ts: POST/PATCH/DELETE y body opcional; pruebas de cliente y admins-api |
| DG-2 | Reutilizado sin cambios adicionales: errores de 005 descartan input/msg/ctx; admins-foundation y admins-copy |
| DG-3 | Aplicado en router.tsx/destinations.ts: Administradores disponible solo para SUPERADMIN, mismo RequireRole; nav-roles/guards verifican acceso |
| DG-4 | PasswordField de 005 reutilizado, oculto por defecto y new-password; formularios con estado local |
| DG-5 | account-rules importa la política de email de profile; no hay política duplicada |
| DG-6 | no-console ya cubre src completo; admins-integrity comprueba que ESLint rechaza una llamada ficticia |
| DG-7 | password-rules expone validateNewPassword/confirmationMatches; validatePassword conserva reglas del perfil; operation reexporta OpIdentity |
| PT-1 | Aplicado valor por defecto: me exactamente no gestionable; creación rechaza también trim/lowercase me |
| PT-2 | Aplicado: todas las escrituras de admins/api.ts usan forbidden caller |

Responsables: cliente/guard/componentes siguen perteneciendo a 001; email/contraseñas/identidad compartidos a 005; coordinador y pantalla a 006. No se modificaron los documentos de 001/005 en este incremento. La referencia histórica de 001 «004 (antes 006)» sigue siendo una corrección documental pendiente en su módulo propietario.

Las filas externas de la sección 3 conservan su estado abierto. Se revisaron rutas, middleware y versión de bcrypt por lectura el 2026-10-25; no hubo prueba real, cambio de configuración ni cambio de backend. Autorización real y CORS no quedan resueltos por mocks. P6/D5 y PE-1 continúan bloqueando producción; PE-2/PE-3 se advierten en la UI, PE-4/PG-1–PG-3 requieren comprobación real.
