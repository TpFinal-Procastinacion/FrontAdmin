# Cambios compartidos de 005 — aplicados

**Auditoría e implementación: 2026-10-25.** 001 ya tenía SPA, sesión, cliente, guards y componentes. Se verificaron
las capacidades reales y se incorporaron SP-1 a SP-7 en sus módulos propietarios; no se creó otra sesión ni otro cliente.
Los documentos de 001 y `docs/contrato-apiadmin.md` permanecen sin cambios.

| Id | Estado y archivos | Evidencia |
|---|---|---|
| SP-1 / DEP-1 | Aplicado: app/router.tsx, destinations.ts, routes/routeRoles.ts | /perfil para ambos roles, menú activo y retorno seguro después de login; profile-page |
| SP-2 / DEP-2 | Aplicado: session/context.ts, machine.ts, SessionProvider.tsx | applyProfile y PROFILE_UPDATED con generación/adminId; perfil único en memoria, email nunca persistido; session-apply-profile y email-form |
| SP-3 / DEP-3 | Aplicado: api/client.ts | requestProtectedMutation PATCH con JSON, Bearer, zona, abort de sesión, guards antes/después y 401 único; api-client-mutation |
| SP-4 / DEP-4 | Aplicado: api/errors.ts | fieldErrors y textDetail; descartados input/msg/ctx/cuerpo/texto. detail histórico siempre vacío, sin cause ni respuesta cruda; api-errors, errors y profile-secrets |
| SP-5 / DEP-5 | Aplicado: components/form/PasswordField.tsx; TextField.tsx anuncia errores | Campo controlado, autocomplete, aria-pressed y reocultamiento al vaciar; password-field, password-form y axe |
| SP-6 / DEP-6 | Aplicado: machine.ts, SessionProvider.tsx, messages.ts, LoginPage.tsx, RequireSession.tsx | endSession passwordChanged con guard, abort y generación nueva; aviso propio y replace al login, sin retorno al formulario ni revocación |
| SP-7 | Verificado: eslint.config.js ya exige no-console para src y tests | Lint limpio, prueba en memoria detecta no-console severity 2 bajo src/profile; auditoría profile-integrity |

El adaptador compartido `api/adapters/admins.ts` ahora admite email null como especifica el contrato; ignora
campos ajenos. La incorporación de conflict/badRequest requirió completar los mensajes fijos de los bloques de
002/003 para esos tipos. Sus métricas, filtros, endpoints y disponibilidad permanecen sin cambios funcionales;
las regresiones completas pasaron.

## Contratos externos: ninguno se declara cerrado con mocks

| Id | Responsable | Estado / evidencia pendiente |
|---|---|---|
| P1 | APIAdmin / QA | Middleware conocido; falta verificar origen real y preflight PATCH de ambas rutas en navegador |
| PE-1 | APIAdmin | El 422 de contraseña puede incluir input. Se descarta en el cliente; la corrección del backend sigue bloqueando producción |
| PE-2 | APIAdmin | No hay revocación confirmada; el cierre tras cambiar contraseña es local y no afecta otras sesiones |
| PE-3 | APIAdmin | Verificación de cuenta activa y semántica del 403 propias del servidor pendientes de validación real |
| PE-4 | APIAdmin / QA | Matriz real de 72/73/128 bytes, ASCII/multibyte y truncamiento pendiente; no se introdujo límite por bytes en el panel |
| P6/D5 | APIAdmin / despliegue | Cuenta de entorno solo desarrollo/QA; condición de producción conservada |

Las pruebas reales T028/T036/T048/T054 están preparadas como base, omitidas sin habilitación explícita y diferidas
hasta después de 006 por el usuario. Ver quickstart B para la matriz completa y los casos que requieren navegador/proxy.
La revisión manual de accesibilidad y anchos de T058 sigue pendiente. No se modificaron APIAdmin, ETL ni Firestore.
