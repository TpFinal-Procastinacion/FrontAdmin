# Contrato de UI: rutas y guards

| Ruta | Guard | Comportamiento |
|---|---|---|
| `/login` | `RedirectIfAuthenticated` | Si `authenticated` → `replace('/')` o `returnTo` válido |
| `/` | `RequireSession` + `RequireRole([SUPERADMIN, Admin])` | Inicio placeholder dentro de `AppLayout` |
| `/administradores` | `RequireSession` + `RequireRole([SUPERADMIN])` | Reservada para 004 (antes 006): pantalla "Próximamente" sin acciones. Admin → `/acceso-denegado` ("No tenés permiso para esta sección"). La entrada de menú sigue no activable hasta 004 |
| `/acceso-denegado` | `RequireSession` | Mensaje + enlace a Inicio |
| `*` | — | 404 |

`RequireSession`:
- `verifyingProfile` → indicador neutral (sin layout privado).
- `recoverableError` → pantalla de error con Reintentar / Cerrar sesión.
- `anonymous`/`rejected` → `replace('/login', { state: { returnTo } })`.
- `authenticated` → renderiza hijos.

`RequireRole`: rol no permitido → `/acceso-denegado` (sesión intacta).

`returnTo`: ver `research.md` R7.
