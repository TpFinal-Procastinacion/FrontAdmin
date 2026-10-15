# Tasks: 001-acceso-panel

**Input**: `spec.md`, `plan.md`, `research.md`, `data-model.md`, `contracts/`, `quickstart.md`
**Formato**: `[ID] [P?] [US?] Descripción` — `[P]` = paralelizable (archivos distintos, sin dependencias pendientes).
**Rutas**: relativas a `FrontAdmin/`.
**Tests**: incluidos (Constitution VIII y plan de pruebas). Escribirlos antes de la implementación de cada historia y verificar que fallen.

---

## Phase 1: Setup

- [x] T001 Crear proyecto Vite React+TS en la raíz de `FrontAdmin/` (`package.json`, `index.html`, `vite.config.ts` con puerto 5173, `tsconfig.json` con `strict` e `include: ["src", "tests"]`) sin pisar `docs/`, `specs/`, `.specify/` ni `prototypes/`. Antes de crear `index.html`, comprobar que no exista en la raíz; si existe, detenerse y revisar (el del prototipo ya se movió a `prototypes/legacy/`, plan §Fuentes). No importar nada de `prototypes/legacy/` ni migrar su sesión en `localStorage`, su URL de API guardada ni Chart.js por CDN (R11)
- [x] T002 Instalar dependencias: `react-router-dom`; dev: `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`. Las de testing (`vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `msw`, `vitest-axe`) instaladas por autorización expresa del solicitante (ver plan.md, excepción al Principio VIII; no es validación formal del área C). No agregar otros frameworks
- [x] T003 [P] Scripts en `package.json`: `dev`, `build`, `test`, `lint`, `typecheck` (`tsc --noEmit`)
- [x] T004 [P] Configurar ESLint (`eslint.config.js`) incluyendo regla `no-console` (FR-008, SC-005) e ignorando `prototypes/`
- [x] T005 [P] Configurar Vitest (`vite.config.ts` → `test`) con jsdom y `tests/setup.ts` (jest-dom, vitest-axe, MSW server, limpieza de `sessionStorage`). Implementado con `vitest.workspace.ts` (proyectos unit e integration), `tests/setup.*.ts` y entorno `tests/env/jsdom-native-abort.ts`.
- [x] T006 [P] Crear `.env.example` con `VITE_API_BASE_URL=http://localhost:8000` y agregar `.env` a `.gitignore`

## Phase 2: Foundational (bloquea todas las historias)

- [x] T007 [P] `src/config/env.ts`: leer y validar `VITE_API_BASE_URL`; error claro si falta (FR-020)
- [x] T008 [P] `src/styles/tokens.css` y `src/styles/global.css`: tokens crema / azul oscuro / celeste, foco visible, estados de error no solo por color (FR-031, FR-032)
- [x] T009 [P] `src/api/errors.ts`: `ApiError` con `kind` (`network`, `unauthorized`, `forbidden`, `notFound`, `validation`, `server`, `invalidResponse`, `aborted`) y normalización de `detail` string o lista (data-model §4)
- [x] T010 `src/api/client.ts`: `fetch` único con base URL, `Authorization: Bearer` opcional, `X-Client-Timezone` con la zona de la sesión en consultas protegidas, `AbortSignal`, captura de `generation` y descarte de respuestas de generación vieja, también antes de tratar un 401 (FR-015, FR-019c, R9). Exponer `requestProtected(path, { query?, signal, expectedGeneration })` según data-model §6: cancela si aborta `signal` o la señal de la generación, compara `expectedGeneration` al iniciar y al resolver. Depende de T007, T009
- [x] T011 [P] `src/api/adapters/auth.ts`: `login(username, password, timezone)` + validación de `{access_token, token_type, expires_at}` (contracts/apiadmin-auth.md)
- [x] T012 [P] `src/api/adapters/admins.ts`: `getMe()` + validación de `AdminResponse` → `AdminProfile` (data-model §3)
- [x] T013 [P] `src/session/timezone.ts`: zona IANA del navegador + mapa de alias (`America/Buenos_Aires` → `America/Argentina/Buenos_Aires`), sin fallback silencioso (FR-004, R8)
- [x] T014 [P] `src/session/storage.ts`: leer/escribir/borrar `frontadmin.session.v1` con validación del esquema `StoredSession`; nunca guarda contraseña (FR-019, data-model §2)
- [x] T015 `src/session/machine.ts`: reducer puro con los 6 estados y transiciones de data-model §1, incluyendo `generation` (FR-019c)
- [x] T016 `src/session/SessionProvider.tsx`: contexto que conecta máquina, storage, client y adaptadores; acciones `login`, `retry`, `logout`, `expire`; único manejador de 401 (FR-016, una sola vez). Publicar el `SessionSnapshot` de data-model §6 (`generation`, `adminId` desde `AdminResponse.admin_id` de `/me`, `timezone`, `expiresAt`, `rol`, `sessionAbortSignal`), sin token ni perfil completo y sin deducir datos del token. Depende de T010–T015
- [x] T017 `src/app/router.tsx` + `src/app/App.tsx` + `src/main.tsx`: `createBrowserRouter` con `/login`, `/`, `/administradores`, `/acceso-denegado`, `*` (contracts/ui-routes.md)
- [x] T018 [P] `tests/msw/handlers.ts`: handlers de login (200/401/422/5xx/red) y `/me` (200 SUPERADMIN, 200 Admin, 200 inactivo, 200 rol desconocido, 401, 404, 5xx, red)
- [x] T019 [P] Tests unitarios `tests/unit/machine.test.ts`: todas las transiciones de data-model §1 y descarte por generación (FR-019c). Agregar `tests/unit/client.test.ts` para `requestProtected`: Bearer y `X-Client-Timezone`, cancelación por cualquiera de las dos señales, 401 de generación vieja tratado como `aborted` sin cerrar la sesión nueva (data-model §6)
- [x] T020 [P] Tests unitarios `tests/unit/storage.test.ts`: esquema válido, JSON corrupto, versión distinta, campos faltantes → descartar (Edge Cases)
- [x] T021 [P] Tests unitarios `tests/unit/errors.test.ts` y `tests/unit/timezone.test.ts`

**Checkpoint**: base lista; las historias pueden empezar.

## Phase 3: US1 — Iniciar sesión (P1) 🎯 MVP

**Independent Test**: login con cuenta activa entra al área privada; contraseña errónea muestra el mensaje en el formulario.

- [x] T022 [P] [US1] Test de integración `tests/integration/login.test.tsx`: US1.1–US1.7 (éxito → `/me` → bienvenida; 401; campos vacíos con foco; doble envío = 1 request (SC-004); red; 5xx; mostrar/ocultar contraseña)
- [x] T023 [P] [US1] Test `tests/integration/profile.test.tsx`: `/me` 404 y rol desconocido → "No se pudo obtener tu perfil de administrador"; `is_active=false` → "Tu cuenta está desactivada"; sesión borrada (FR-011–FR-013, Q2, Q3)
- [x] T024 [P] [US1] Componentes `src/components/form/{TextField,PasswordField,Button,Alert}.tsx` con labels visibles, `aria-live` en `Alert`, toggle de contraseña con estado anunciado (FR-002, FR-031)
- [x] T025 [US1] `src/pages/LoginPage.tsx`: validación de obligatorios, "Ingresando…", bloqueo de doble envío, mensajes diferenciados, vaciar/ocultar contraseña tras cada intento y al salir, conservar usuario (FR-001–FR-008). Depende de T016, T024
- [x] T026 [US1] Mensaje 422 por zona horaria: "Tu zona horaria no es compatible con el servidor" (FR-004, Edge Cases)
- [x] T027 [US1] `src/pages/HomePage.tsx`: bienvenida "Hola, {username}", rol y aviso de próximas versiones (FR-027a, Q4)

**Checkpoint**: login funcional de punta a punta con API simulada.

## Phase 4: US2 — Proteger páginas y respetar la sesión (P1)

**Independent Test**: URL directa sin sesión → login; vencimiento y 401 → login con aviso; 403 y red no cierran sesión.

- [x] T028 [P] [US2] Test `tests/integration/guards.test.tsx`: US2.1 (sin contenido protegido en ningún frame, retorno a ruta pedida), US2.7 (login con sesión → `/`) (FR-021–FR-023, SC-002)
- [x] T029 [P] [US2] Test `tests/integration/restore.test.tsx`: recarga con sesión válida (indicador neutral → área), vencida, corrupta, `/me` red/5xx → error con Reintentar y Cerrar sesión (US2.2, US2.8, FR-019a, FR-019b, Q5)
- [x] T030 [P] [US2] Test `tests/integration/expiry.test.tsx`: timers falsos hasta `expires_at`; 401 concurrentes → un solo cierre y un mensaje; 403 y red no cierran (US2.3–US2.6, FR-016–FR-018, SC-003)
- [x] T031 [P] [US2] `src/routes/returnTo.ts` + test `tests/unit/returnTo.test.ts`: solo rutas internas registradas y permitidas por rol (FR-021, R7)
- [x] T032 [US2] `src/routes/RequireSession.tsx` y `RedirectIfAuthenticated.tsx` según contracts/ui-routes.md (FR-021–FR-023)
- [x] T033 [US2] `src/pages/SessionErrorPage.tsx` (o componente) para `recoverableError`: "Reintentar" y "Cerrar sesión", sin reintento automático (FR-019b, Q5)
- [x] T034 [US2] Expiración en `SessionProvider`: `setTimeout` a `expires_at`, re-chequeo en `visibilitychange` y antes de cada navegación protegida/request (FR-016, R10)
- [x] T035 [US2] Restauración en arranque: storage → `expires_at` → `/me` (FR-019a)
- [x] T036 [US2] Mensajes de sesión: "Tu sesión expiró. Ingresá nuevamente", "No tenés permiso para esta acción", "Sin conexión con el servidor" (FR-016–FR-018)

## Phase 5: US3 — Navegación según rol (P1)

**Independent Test**: comparar menú con cuenta `Admin` y `SUPERADMIN`.

- [x] T037 [P] [US3] Test `tests/integration/nav-roles.test.tsx`: US3.1–US3.4 (entrada de gestión solo SUPERADMIN, "Próximamente" no activable, `/administradores` por URL: Admin → "No tenés permiso para esta sección", SUPERADMIN → pantalla "Próximamente" sin acciones) (FR-027, FR-028, SC-006)
- [x] T038 [P] [US3] `src/app/destinations.ts`: lista de destinos (Inicio, Mi perfil, Gestión de administradores) con rol requerido y disponibilidad (FR-027, Key Entities)
- [x] T039 [US3] `src/routes/RequireRole.tsx` + `src/pages/ForbiddenPage.tsx` + `src/pages/AdminsComingSoonPage.tsx` ("Próximamente", sin CRUD ni llamadas a `/api/admin/admins`) (FR-028)
- [x] T040 [US3] `src/components/layout/Nav.tsx`: filtrado por rol y "Próximamente" con `aria-disabled` (FR-027, FR-028)

## Phase 6: US4 — Cerrar sesión (P2)

**Independent Test**: logout y botón Atrás.

- [x] T041 [P] [US4] Test `tests/integration/logout.test.tsx`: US4.1–US4.4 (limpieza de storage, "Cerraste sesión", Atrás sin contenido protegido tras logout **y tras vencimiento**, respuesta tardía tras logout ignorada) (FR-024–FR-026, FR-019c, SC-008)
- [x] T042 [US4] Acción `logout` en `SessionProvider`: abortar requests, `generation++`, `removeItem`, `navigate('/login', { replace: true })` con mensaje (FR-024, FR-025)
- [x] T043 [US4] Botón "Cerrar sesión" en `Header` sin prometer revocación en el servidor (FR-024, FR-026)
- [ ] T044 [US4] Verificación manual de pestañas (quickstart #10–#12): pestaña nueva sin sesión, duplicada, restaurada (US4.5, US4.6)

## Phase 7: US5 — Layout adaptable y accesible (P2)

**Independent Test**: 320 / 768 / 1280 px, mouse, táctil y teclado.

- [x] T045 [P] [US5] Test `tests/integration/a11y.test.tsx`: axe sin violaciones en Login, Bienvenida, Acceso denegado y error de sesión; menú compacto con Escape devuelve foco a "Menú" (FR-031, SC-007)
- [x] T046 [US5] `src/components/layout/{AppLayout,Header}.tsx`: identidad, `username`, rol, navegación y "Cerrar sesión" (FR-029)
- [x] T047 [US5] Responsive: barra lateral en escritorio, botón "Menú" con `aria-expanded` bajo 768 px, sin scroll horizontal desde 320 px (FR-030)
- [x] T048 [US5] Revisión de textos: todo en español (FR-033)

## Phase 8: Polish y verificación

- [x] T049 [P] `src/pages/NotFoundPage.tsx` para `*`
- [ ] T050 Auditoría SC-005: inspeccionar storage, consola y red tras login correcto, fallido y logout; confirmar que no hay contraseñas ni tokens en consola/logs
- [x] T051 Ejecutar `npm run lint`, `npm run typecheck`, `npm test` sin errores (pruebas con MSW: no prueban CORS ni integración real)
- [ ] T052 Recorrer `quickstart.md` completo contra `APIAdmin/FastApi` real y registrar resultados. Bloqueada hasta que P1 (CORS) esté aplicado y verificado en FastApi
- [x] T053 [P] Revisar que el mapeo FR/US/SC del "Plan de pruebas" de `plan.md` (corregido el 2026-10-13 contra la spec vigente) siga alineado si la spec cambió durante la implementación
- [x] T054 [P] Actualizar `README.md` de FrontAdmin con requisitos, `.env` y comandos

---

## Dependencias

- Setup (T001–T006) → Foundational (T007–T021) → historias.
- US1 es el MVP. US2 depende de US1 para probar el flujo completo, pero sus guards pueden hacerse en paralelo.
- US3 y US5 comparten el layout: hacer T046 antes de T040 si se trabaja en serie.
- US4 depende de `SessionProvider` (T016) y del `Header` (T046 o un stub).
- Polish al final.

## Paralelización sugerida

- Foundational: T007, T008, T009, T011, T012, T013, T014 y T018–T021 en paralelo; luego T010 → T015 → T016 → T017.
- Dentro de cada historia: los tests `[P]` y los componentes `[P]` juntos, luego las tareas que los integran.

## Estrategia

1. **MVP**: Setup + Foundational + US1 → validar el login contra la API real.
2. US2 + US3 (completa la seguridad y la navegación P1).
3. US4 + US5 (P2).
4. Polish y quickstart.

## Fuera de alcance / condiciones

- Sin cambios en APIAdmin. D5 es condición para producción. P1 (CORS) está pendiente en `APIAdmin/FastApi` y bloquea solo T052 y la integración desde el navegador; el origen de producción también sigue pendiente.
- G-TEST resuelto para este trabajo por autorización expresa del solicitante (plan.md, research.md R5). Es una excepción registrada al Principio VIII, que no cambia; no equivale a validación formal del área C.

## Evidencia de verificación (2026-10-15, Node v24.14.0, npm 11.9.0)

- Las pruebas se redactaron antes de poder ejecutarse; no se observó que fallaran antes de implementar. Primera ejecución real: 34 fallos por incompatibilidad AbortSignal jsdom/undici (corregida con `tests/env/jsdom-native-abort.ts`), luego 3 fallos de prueba/aplicación corregidos (ver abajo).
- `npm test`: 14 archivos, 107 pruebas aprobadas (unit 65, integration 42). Sin pruebas, `vitest run` sale con código 1.
- `npm run typecheck`, `npm run lint`, `npm run build`: sin errores.
- Correcciones: `RedirectIfAuthenticated` mostraba nada si `/me` fallaba por red/5xx tras el login (ahora `SessionErrorPage`); la prueba de 401 concurrentes ahora lanza 3 `requestProtected` simultáneos con barrera y verifica un único cierre; el reintento de `restore` registra el handler recuperado antes de pulsar; `guards` usaba un título obsoleto.
- Las pruebas usan MSW: no prueban CORS ni integración real. `npm audit` informa 8 vulnerabilidades en devDependencies (sin atender).
- Pendientes manuales/externos: T044, T050 (ver `manual-checks.md`), T052 (ver `backend-request-cors.md`).
