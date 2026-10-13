# Data Model (cliente): 001-acceso-panel

Modelo de estado del frontend. No hay tablas de base de datos.

## 1. Máquina de estados de sesión

| Estado | Significado | UI |
|---|---|---|
| `anonymous` | Sin credencial | Login |
| `authenticating` | `POST /auth/login` en curso | Login con botón ocupado |
| `verifyingProfile` | Credencial vigente, `GET /me` en curso | Indicador neutral, sin contenido protegido |
| `authenticated` | Credencial + perfil válidos | Área privada |
| `recoverableError` | Credencial vigente, `/me` falló por red/5xx | Error + "Reintentar" + "Cerrar sesión" |
| `rejected` | Perfil inválido (404, rol desconocido, inactivo) | Login con mensaje; sesión borrada |

Transiciones (evento → destino):

| Desde | Evento | Hacia | Efecto |
|---|---|---|---|
| inicio | `BOOT` sin datos válidos | `anonymous` | limpiar clave si corrupta |
| inicio | `BOOT` con `expires_at` vencido | `anonymous` | limpiar + aviso de expiración |
| inicio | `BOOT` con datos válidos | `verifyingProfile` | — |
| `anonymous`/`rejected` | `SUBMIT_LOGIN` | `authenticating` | generation++ |
| `authenticating` | `LOGIN_OK` | `verifyingProfile` | guardar credencial |
| `authenticating` | `LOGIN_FAIL` | `anonymous` | mensaje según error |
| `verifyingProfile` | `PROFILE_OK` | `authenticated` | guardar perfil mínimo |
| `verifyingProfile` | `PROFILE_REJECTED` | `rejected` | limpiar |
| `verifyingProfile` | `PROFILE_UNAUTHORIZED` | `anonymous` | limpiar + aviso de expiración |
| `verifyingProfile` | `PROFILE_TRANSIENT` | `recoverableError` | conservar credencial |
| `recoverableError` | `RETRY` | `verifyingProfile` | — |
| `authenticated` | `EXPIRED` / 401 | `anonymous` | limpiar + aviso, generation++ |
| cualquiera | `LOGOUT` | `anonymous` | limpiar, abortar, generation++, `replace('/login')` |

Eventos con `generation` distinta a la vigente se ignoran.

## 2. Esquema persistido (`sessionStorage["frontadmin.session.v1"]`)

```ts
type StoredSession = {
  v: 1;
  accessToken: string;        // no vacío
  tokenType: "bearer";        // case-insensitive al leer
  expiresAt: number;          // epoch ms, entero > 0
  timezone: string;           // IANA usada en el login
  profile?: { username: string; rol: "SUPERADMIN" | "Admin" }; // solo para pintar; siempre se re-verifica
};
```
Validación: JSON parseable, `v === 1`, tipos correctos. Cualquier falla → `removeItem` y `anonymous`. Nunca se guarda la contraseña ni el perfil completo.

## 3. Perfil en memoria

`AdminProfile { adminId, username, email, rol, isActive }` adaptado desde `AdminResponse`. Válido solo si `rol ∈ {SUPERADMIN, Admin}` y `is_active === true`.

## 4. Taxonomía de errores (`ApiError.kind`)

| kind | Origen | Tratamiento |
|---|---|---|
| `network` | fetch rechaza / timeout | login: mensaje de conexión; `/me`: `recoverableError` |
| `unauthorized` | 401 | login: credenciales inválidas; resto: expiración |
| `forbidden` | 403 | acceso denegado, sesión intacta |
| `notFound` | 404 | en `/me`: rechazo (Q2) |
| `validation` | 422 (`detail` lista) | login: mensaje genérico / timezone |
| `server` | 5xx | como `network` |
| `invalidResponse` | forma inesperada | en `/me`: rechazo; en login: error genérico |
| `aborted` | abort/generación vieja | ignorar |

## 5. Destinos de navegación

| Ruta | Acceso | Roles |
|---|---|---|
| `/login` | pública (redirige a `/` si `authenticated`) | — |
| `/` | protegida | SUPERADMIN, Admin |
| `/administradores` | protegida, reservada para 004 (antes 006; pantalla "Próximamente", sin CRUD) | SUPERADMIN (Admin → `/acceso-denegado`) |
| `/acceso-denegado` | protegida | SUPERADMIN, Admin |
| `*` | 404 | — |

Rutas de 002–004 se registran en sus features con su lista de roles. 004 (antes 006) reemplaza el contenido
de `/administradores` sin cambiar la ruta.

## 6. Interfaz pública de sesión (consumida por 002–004)

Definida por `specs/002-analiticas-actividad/contracts/session-integration.md` §2–§3; 001 la
implementa en `SessionProvider` y `api/client.ts`.

```ts
type AuthenticatedSessionSnapshot = {
  status: "authenticated";
  generation: number;
  adminId: number;            // AdminResponse.admin_id de GET /me; nunca del token
  timezone: string;           // IANA usada en el login (StoredSession.timezone)
  expiresAt: number;          // epoch ms
  rol: "SUPERADMIN" | "Admin";
  sessionAbortSignal: AbortSignal; // se aborta en logout, expiración, 401 y nuevo login
};

type SessionSnapshot =
  | AuthenticatedSessionSnapshot
  | { status: "anonymous" | "authenticating" | "verifyingProfile"
      | "recoverableError" | "rejected"; generation: number };

declare function requestProtected(
  path: string,
  options: { query?: Readonly<Record<string, string | number>>; signal: AbortSignal; expectedGeneration: number }
): Promise<unknown>;
```

- El snapshot no contiene token, contraseña ni el perfil completo.
- `adminId` existe en la API (`admin_router.py`, `AdminResponse.admin_id: int`); no hay
  incompatibilidad de contrato. No se persiste: se obtiene de `/me` en cada restauración.
- `requestProtected` adjunta Bearer y `X-Client-Timezone` (zona del snapshot) a toda consulta
  protegida, cancela si aborta `signal` o `sessionAbortSignal`, y compara `expectedGeneration`
  antes de iniciar y al resolver éxito o error. Un 401 solo se trata si la generación sigue
  vigente; si no, el resultado es `aborted`.
