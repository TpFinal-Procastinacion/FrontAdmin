# Contrato consumido: autenticación y perfil

Fuente de verdad: `docs/contrato-apiadmin.md` y `docs/openapi-apiadmin.json`. Este archivo solo resume lo que usa 001.

## POST /api/admin/auth/login
- Request: `{ "username": string, "password": string, "timezone": IANA }`
- 200: `{ "access_token": string, "token_type": "bearer", "expires_at": number /* epoch ms */ }`
- 401: `{ "detail": "Usuario o contraseña incorrectos" }`
- 422: `{ "detail": [ ... ] }` (lista; p. ej. timezone inválida)
- 5xx: `{ "detail": "internal_error" }`

## GET /api/admin/admins/me
- Header: `Authorization: Bearer <access_token>`
- 200: `AdminResponse { admin_id, username, email, rol: "SUPERADMIN"|"Admin", is_active, created_by, created_at }`
- 401: `"No autenticado o sesión expirada"` → expiración.
- 404: admin de entorno (`.env`) → rechazo (Q2).
- Nota: la API no valida `is_active`; el cliente rechaza si es `false`.

## Sin endpoint de logout
El logout es local. El token sigue válido en el backend hasta `expires_at`.

## Dependencias
- **P1 CORS**: **pendiente** en `APIAdmin/FastApi` (`app/main.py` no registra `CORSMiddleware`). Cambio y verificación propuestos en `docs/contrato-apiadmin.md` §13.1. Bloquea la integración desde el navegador, no las pruebas con MSW.
- **D5**: condición para producción (APIAdmin).
