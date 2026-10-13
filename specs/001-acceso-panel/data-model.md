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
| `/acceso-denegado` | protegida | SUPERADMIN, Admin |
| `*` | 404 | — |

Rutas de 002–006 se registran en sus features con su lista de roles.
