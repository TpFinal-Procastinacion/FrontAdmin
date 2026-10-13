# Quickstart: validar 001-acceso-panel

## Requisitos previos
1. Docker con `analytics_postgres` (5432) y `analytics_redis` (6379) levantados.
2. APIAdmin/FastApi con CORS (P1) para `http://localhost:5173` y `http://127.0.0.1:5173`. **Pendiente**: FastApi todavía no registra `CORSMiddleware`; la propuesta (`CORS_ALLOW_ORIGINS`) está en `docs/contrato-apiadmin.md` §13.1. Sin P1, solo se pueden ejecutar las pruebas con MSW, que no prueban CORS.
3. Levantar APIAdmin (módulo `app/main.py`): `cd APIAdmin/FastApi/service && .venv/bin/python -m uvicorn app.main:app --port 8000` (POSIX; en Windows usar un entorno virtual creado para Windows).
4. Cuentas de prueba: un `SUPERADMIN` (CLI `create_superadmin`) y un `Admin` (vía API), más una cuenta `Admin` desactivada.
5. FrontAdmin: `cp .env.example .env` (`VITE_API_BASE_URL=http://localhost:8000`), `npm install`, `npm run dev`.

## Comandos
- `npm run dev` — dev server en 5173
- `npm test` — Vitest (unidad + integración con MSW)
- `npm run lint` y `npm run typecheck`

## Escenarios manuales (contra API real)

| # | Escenario | Esperado | Ref |
|---|---|---|---|
| 1 | Login SUPERADMIN válido | Área privada con username y rol | SC-001, US1 |
| 2 | Contraseña incorrecta | Mensaje de credenciales, sin sesión | FR-006, FR-007 |
| 3 | Admin del `.env` | "No se pudo obtener tu perfil de administrador" | Q2 |
| 4 | Cuenta inactiva | Acceso rechazado, sesión borrada | FR-013 |
| 5 | Recargar con sesión | Indicador neutral → área privada | US2.2, FR-019a |
| 6 | Recargar con API apagada | Error + Reintentar; al levantar API y reintentar → área privada | US2.8, FR-019b |
| 7 | Editar `expiresAt` en DevTools a pasado y recargar | Login con aviso de expiración | FR-016, FR-019a |
| 8 | Corromper la clave en DevTools | Login, sin contenido protegido | Edge case |
| 9 | Logout y Atrás | No vuelve a mostrar contenido protegido | US4.2, FR-025 |
| 9b | Vencimiento (editar `expiresAt` a pasado en uso) y Atrás | Login con aviso; Atrás no muestra contenido protegido | FR-016, FR-025, SC-008 |
| 9c | `/administradores` por URL con Admin y con SUPERADMIN | Admin: "No tenés permiso para esta sección"; SUPERADMIN: "Próximamente" sin acciones | FR-028, US3.4 |
| 10 | Abrir URL del panel en pestaña nueva | Pide login | US4.5 |
| 11 | Duplicar pestaña con sesión | Restaura en la copia; logout en una no afecta la otra | US4.6 |
| 12 | Restaurar pestaña cerrada (Ctrl+Shift+T) | Si hay copia, pasa por restauración | US4.6 |
| 13 | Anchos 320 / 768 / 1280 px | Layout usable, menú colapsable < 768 | FR-030+ |
| 14 | Solo teclado | Login, navegación y logout operables con foco visible | FR-031+ |
