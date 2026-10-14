# Cambios compartidos requeridos

**Feature**: `005-perfil-admin`. Ninguno se aplica en este paso: se registran para el módulo propietario. 001 está solo diseñado (no hay código de la SPA), así que son cambios de diseño a incorporar en 001 o a resolver al implementarlo.
005 no edita sus documentos.

## Capacidades de 001 reutilizadas sin cambios

| Capacidad (diseñada) | Origen | Uso en 005 |
|---|---|---|
| Estados de sesión, `generation`, `sessionAbortSignal`, `AuthenticatedSessionSnapshot` | 001 data-model §1, §6 | identidad de operación y cancelación |
| Cliente protegido: Bearer, `X-Client-Timezone`, comparación de generación, 401 único | 001 `api/client.ts` | base de las tres operaciones |
| `ApiError.kind` | 001 data-model §4 | mapeo de errores |
| `getMe()` y validación de `AdminResponse` → `AdminProfile` | 001 `api/adapters/admins.ts` (T012) | `GET /me` y validación del 200 de `PATCH /me` |
| `RequireSession`, `RequireRole`, layout, `destinations.ts`, tokens | 001 | ruta, navegación y estilo |
| `TextField`, `PasswordField`, `Button`, `Alert` | 001 `components/form/` (T024) | formularios |

## Cambios mínimos (propietario → cambio)

| Id | Propietario | Qué cambia | Por qué lo necesita 005 | Estado de la decisión |
|---|---|---|---|---|
| SP-1 (DEP-1) | 001 | Registrar la ruta `/perfil` ("Mi perfil", `RequireSession`, ambos roles) en `contracts/ui-routes.md`, `data-model.md` §5, `router.tsx` y activar la entrada en `destinations.ts` | 001 prevé el destino pero no su ruta | **Confirmada (DP-1)**; pendiente de aplicar en 001 |
| SP-2 (DEP-2) | 001 | Exponer el perfil del autenticado y `applyProfile(next, { expectedGeneration, expectedAdminId })` con evento `PROFILE_UPDATED` en `machine.ts`: acepta solo en `authenticated` con identidad vigente, revalida FR-010 a FR-013, no incrementa la generación y **no persiste el email** | actualizar el perfil confirmado sin una segunda copia | Diseño; pendiente de aplicar en 001 |
| SP-3 (DEP-3) | 001 | Operación de escritura del cliente protegido (`PATCH` con cuerpo JSON) que conserve Bearer, generación, aborto, 401 único y normalización, con opción `forbidden: "caller"` (un 403 se devuelve al llamador sin efectos globales) | los dos `PATCH` y la excepción del 403 de contraseña | Diseño; pendiente |
| SP-4 (DEP-4) | 001 | La normalización de errores descarta `input`, `msg`, `ctx` y el cuerpo crudo al parsear; `ApiError` no conserva la respuesta; expone `fieldErrors[{field, code}]`, `textDetail` y distingue 409/400 | evitar que una contraseña eco llegue a UI, consola o trazas | Diseño; pendiente |
| SP-5 (DEP-5) | 001 | `PasswordField` con mostrar/ocultar accesible reutilizable, `autocomplete` configurable y valor controlado desde fuera | formularios de contraseña | Diseño; pendiente |
| SP-6 (DEP-6) | 001 | **Cierre local con aviso**: operación de cierre con motivo `passwordChanged` (limpia credencial y datos de la pestaña actual, aborta la generación, `generation++`, `replace('/login')`) y aviso en el login "Cambiaste tu contraseña. Ingresá nuevamente"; no revoca el token ni toca otras pestañas | tras un cambio confirmado de contraseña | **Requerido (Q-1 = B)**; pendiente de aplicar en 001 (hoy el logout muestra solo "Cerraste sesión", 001 FR-024) |
| SP-7 | 001 | Regla de lint `no-console` en el cliente y en `src/profile/` | evitar rastros de secretos | Diseño; pendiente |

Estos cambios son requisitos para 001: **sus documentos no se modificaron en esta tarea**. Si 001 se implementa antes sin estos puntos, se incorporan en su módulo; 005 no los reimplementa.

## Dependencias en APIAdmin, ETL y App (solo se registran)

| Id | Cambio mínimo y responsable | Estado observado (2026-10-14, por lectura) | Condiciona |
|---|---|---|---|
| PE-1 | Omitir `input` de campos secretos en los 422 de validación (APIAdmin). **Ocultarlo en la interfaz no corrige la exposición del backend** | sin cambio (contrato §10 muestra `input` en 422) | **Bloquea producción**; el cliente ya lo descarta y no lo registra |
| PE-2 | Revocación o versión de credencial tras cambiar la contraseña; logout remoto (APIAdmin) | sin cambio | RP-01; limitación documentada junto al cierre local acordado |
| PE-3 | Verificar `is_active` en operaciones propias y diferenciar el 403 (APIAdmin) | sin cambio | claridad de errores; condiciones de producción ya acordadas en 001 |
| PE-4 | Documentar y verificar el límite de **72 bytes** de bcrypt (APIAdmin) | `bcrypt==4.2.0`, no verificado en ejecución | informativo; si hay truncamiento silencioso, decidir en clarify si el panel avisa o limita en bytes |
| P1 | CORS en `FastApi`, **incluido el preflight de `PATCH`**, verificado contra la instancia real | middleware condicional, sin origen configurado | integración en navegador |
| P6/D5 | Admin de `.env` solo en desarrollo/QA | sin cambio | los 400 solo ocurren en desarrollo/QA; condición de producción conservada |
| Contrato compartido | Registrar PE-1 a PE-4 en §13 y §15 cuando el equipo los acepte | no registrados | — |
