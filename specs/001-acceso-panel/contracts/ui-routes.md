# Contrato de UI: rutas y guards

| Ruta | Guard | Comportamiento |
|---|---|---|
| `/login` | `RedirectIfAuthenticated` | Si `authenticated` → `replace('/')` o `returnTo` válido |
| `/` | `RequireSession` + `RequireRole([SUPERADMIN, Admin])` | Inicio placeholder dentro de `AppLayout` |
| `/acceso-denegado` | `RequireSession` | Mensaje + enlace a Inicio |
| `*` | — | 404 |

`RequireSession`:
- `verifyingProfile` → indicador neutral (sin layout privado).
- `recoverableError` → pantalla de error con Reintentar / Cerrar sesión.
- `anonymous`/`rejected` → `replace('/login', { state: { returnTo } })`.
- `authenticated` → renderiza hijos.

`RequireRole`: rol no permitido → `/acceso-denegado` (sesión intacta).

`returnTo`: ver `research.md` R7.
