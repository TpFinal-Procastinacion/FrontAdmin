# Implementation Plan: Acceso al panel (001-acceso-panel)

**Branch**: `001-acceso-panel` | **Date**: 2026-10-13 (saneado y corregido el 2026-10-13) | **Spec**: [spec.md](./spec.md)

**Input**: Especificación de `specs/001-acceso-panel/spec.md` (v2 + correcciones previas al plan).

**Área responsable**: C — Notificaciones + Admin. **Constitution**: v0.2.1 (borrador).

## Summary

Construir la base del FrontAdmin: login contra APIAdmin, sesión por pestaña en `sessionStorage`
con vencimiento por `expires_at`, verificación de perfil con `GET /api/admin/admins/me` antes de
habilitar cualquier contenido protegido, rutas protegidas por rol, layout responsive con
navegación y logout local. Enfoque: SPA React + TypeScript con Vite, React Router, una máquina de
estados de sesión explícita con "generación de sesión" para descartar respuestas tardías, un
cliente HTTP único con errores normalizados y adaptadores que validan las respuestas. 001 expone
además la interfaz de sesión que consumen las features posteriores (§6 de `data-model.md`).

## Technical Context

**Language/Version**: TypeScript 5.x (modo `strict`), Node 24 LTS para tooling (v24.14.0 disponible).

**Primary Dependencies**: React 18, React DOM, React Router 6 (data router), Vite 5. Sin librería
de componentes UI ni de estado global (ver `research.md` R1–R4).

**Storage**: `sessionStorage` del navegador, una sola clave versionada (`frontadmin.session.v1`).
Sin `localStorage`, cookies ni IndexedDB.

**Testing**: Vitest + React Testing Library + `@testing-library/user-event` + MSW (unidad e
integración con API simulada) + `vitest-axe` para a11y básica. Confirmadas por el solicitante del
módulo el 2026-10-13 y autorizadas expresamente por el solicitante del proyecto el 2026-10-15 (ver
Constitution Check, VIII; no es la validación formal del responsable del área C). Las pruebas con MSW no son integración contra APIAdmin real; esa integración se
hace con `quickstart.md` (manual en v1; Playwright diferido, R5) y requiere P1.

**Target Platform**: Navegadores de escritorio y móviles evergreen (Chrome, Firefox, Edge, Safari
recientes). Anchos de referencia 320, 768 y 1280 px.

**Project Type**: Aplicación web (SPA) que consume APIAdmin; sin backend propio.

**Performance Goals**: Sin metas numéricas en la spec (SC-001 corregido). Guía interna: bundle
inicial liviano (sin librerías UI) y un único `/me` por restauración.

**Constraints**: No modificar APIAdmin. Token opaco Bearer, sin refresh. Dev server en
`http://localhost:5173`, el origen que deberá admitir CORS cuando P1 se aplique en FastApi.
Contraseña nunca persistida.

**Scale/Scope**: Pocos administradores; 4 pantallas en 001 (Login, Inicio de bienvenida, Acceso
denegado, "Próximamente" de gestión de administradores) + layout + estados de sesión.

## Fuentes, backend objetivo y prototipo legado

**Backend objetivo**: `APIAdmin/FastApi`. Arranque verificado en el repositorio:
`uvicorn app.main:app --port 8000` desde `APIAdmin/FastApi/service` (módulo de entrada
`app/main.py`; mismo comando en el `Dockerfile` y en `COMO_EJECUTAR.md`).

**Prototipo legado (decisión C1, 2026-10-13)**: la aplicación React + TypeScript reemplaza al
prototipo HTML/JS como frontend principal. El prototipo (`index.html`, `src/*.js`, `src/styles.css`,
`src/components/`, `src/views/` y su README) se movió a `prototypes/legacy/` sin cambios de
código. Queda fuera del punto de entrada y del build: el `index.html` de Vite es nuevo, `tsconfig`
incluye solo `src/` y `tests/`, ESLint ignora `prototypes/`. No se migran su sesión en
`localStorage`, su URL de API guardada en el navegador ni Chart.js por CDN; la nueva app usa
`sessionStorage` para la sesión y `VITE_API_BASE_URL` por entorno (R1, R11).

## Constitution Check (pre-diseño)

*GATE: debe pasar antes de Fase 0. Re-chequeo al final.*

| Principio | Evaluación | Estado |
|---|---|---|
| I. Frontend consumidor de la API | Solo consume `POST /auth/login` y `GET /admins/me`; ninguna lógica de negocio ni cálculo de roles en el cliente más allá de interpretar `rol`. URL base por entorno, no guardada en el navegador. | ✅ |
| II. Separación de responsabilidades | Capas: `api/` (HTTP + adaptadores), `session/` (estado), `routes/` (guards), `pages/`/`components/` (UI). | ✅ |
| III. Autenticación propia | Login contra APIAdmin (bcrypt en backend); token opaco; sin Firebase ni refresh. | ✅ |
| IV. Roles | `SUPERADMIN` y `Admin`; rol desconocido o cuenta inactiva → rechazo (FR-011, FR-013). Gestión de admins queda para 004 (antes 006); 001 solo reserva su ruta. | ✅ |
| V. Integridad de contratos | Adaptadores validan forma de respuestas; contrato referenciado en `contracts/`. | ✅ |
| VI. Datos sincronizados / sin conexión | Fallo de red ≠ expiración; se conserva credencial y se ofrece reintento (FR-019b). La conservación de resultados en memoria (confirmada) pertenece a 002. | ✅ |
| VII. Diseño y accesibilidad | Tokens crema/azul oscuro/celeste, foco visible, teclado, responsive 320–1280. | ✅ |
| VIII. Verificación y flujo Spec Kit | Pruebas mapeadas a FR (ver Plan de pruebas); necesidad de cada herramienta documentada en R5 y confirmada por el solicitante del módulo. El Principio VIII exige además validación del área responsable: **no existe el registro formal del responsable del área C**; el solicitante del proyecto autorizó expresamente las herramientas el 2026-10-15 (excepción autorizada, ver R5). | ⚠️ Cumple por excepción autorizada por el solicitante |

**Gate G-TEST (Principio VIII) — resuelto por autorización expresa del solicitante (2026-10-15)**:
se instalan las dependencias de testing (001 T002, parte de desarrollo) y se ejecutan las pruebas.
La autorización es del solicitante del proyecto; no se atribuye a otras personas, al responsable
del área C ni al equipo, y el registro formal de validación del área sigue pendiente. El Principio
VIII no se modifica: los frameworks no listados aquí siguen requiriendo necesidad documentada y
validación.

**Dependencias y condiciones**:
- **P1 / CORS**: **pendiente en `APIAdmin/FastApi`**: `app/main.py` no registra `CORSMiddleware`
  y ningún archivo del repositorio define `CORS_ALLOW_ORIGINS`. La afirmación anterior de
  "aplicado y verificado el 2026-10-13" no tiene respaldo en el código; no se pudo identificar la
  instancia usada. La única configuración CORS presente es la de `APIAdmin/Api` (`allow_origins=["*"]`),
  contra la que se escribió el prototipo (puerto 5500); no verifica FastApi porque es otro
  `main.py`. Cambio requerido y verificación: contrato §13 y §13.1. P1 bloquea las pruebas de
  integración desde el navegador contra FastApi (T052), no las unitarias ni las de MSW, que no
  son evidencia de CORS.
- **D5** (bloquear admin del `.env` en producción): **condición para pasar a producción**,
  responsabilidad de APIAdmin. No bloquea el desarrollo; en desarrollo ese admin recibe 404 en
  `/me` y el panel lo rechaza (Q2).

## Diseño técnico

### 1. Build, router, estilos y tests

Vite + React + TS; React Router 6 con `createBrowserRouter`; CSS plano con custom properties
(`styles/tokens.css`) y CSS Modules por componente; Vitest/RTL/MSW autorizados por el solicitante (R5).
Justificación en `research.md` (R1–R5).

### 2. Estructura de carpetas

Ver "Project Structure".

### 3. Estados de sesión

`anonymous → authenticating → verifyingProfile → authenticated`, más `recoverableError` y
`rejected`. Diagrama, eventos y transiciones en `data-model.md` §1.

### 4. Restauración segura y limpieza

Al arrancar: leer clave → validar esquema → comprobar `expires_at` → `verifyingProfile` (`/me`).
Ningún contenido protegido se renderiza hasta `authenticated`. Limpieza total (`removeItem` +
reset de estado + aborto de requests + incremento de generación) en logout, expiración, 401,
404 de `/me`, rol desconocido, cuenta inactiva o datos corruptos. Red/5xx en restauración →
`recoverableError` conservando la credencial (FR-019a/b).

### 5. Errores centralizados y respuestas tardías

`api/client.ts` normaliza a `ApiError` (`network`, `unauthorized`, `forbidden`, `notFound`,
`validation`, `server`, `invalidResponse`, `aborted`). Cada request lleva la `generation` vigente
y un `AbortSignal`; al resolverse, si `generation` cambió se descarta (FR-019c). La comparación
se hace también antes de tratar un 401, para que un 401 tardío no cierre una sesión nueva.
Taxonomía en `data-model.md` §4.

### 6. Interfaz de sesión para features posteriores

001 expone, sin publicar el token, la interfaz definida en
`specs/002-analiticas-actividad/contracts/session-integration.md` y resumida en `data-model.md` §6:

- `AuthenticatedSessionSnapshot { status: "authenticated", generation, adminId, timezone,
  expiresAt, rol, sessionAbortSignal }` y estados no autenticados con su `generation`.
- `adminId` = `admin_id` de `AdminResponse` obtenido en `GET /me` (verificado en
  `admin_router.py`: `admin_id: int`). No se deduce del token.
- `sessionAbortSignal` = señal del `AbortController` de la generación vigente (R9); se aborta en
  logout, expiración, 401 y nuevo login.
- `requestProtected(path, { query?, signal, expectedGeneration }) → Promise<unknown>`: GET del
  cliente único; adjunta Bearer y `X-Client-Timezone` con la zona de la sesión, cancela si
  aborta cualquiera de las dos señales y compara `expectedGeneration` antes de iniciar y al
  resolver éxito o error (incluido 401).

Las features no leen `sessionStorage` ni fabrican el header Bearer.

### 7. Rutas y destino

`/login` (pública), `/` (bienvenida dentro del layout, FR-027a), `/administradores` (reservada
para 004 (antes 006): `RequireRole([SUPERADMIN])` con pantalla "Próximamente"; un Admin va a
`/acceso-denegado` con "No tenés permiso para esta sección"), `/acceso-denegado`, `*` (404).
`RequireSession` protege el layout privado; `RequireRole` por ruta. La entrada de menú de
gestión sigue "Próximamente" y no activable hasta 004 (antes 006) (FR-027, FR-028); 001 no implementa CRUD.
Retorno post-login solo si `returnTo` es ruta interna conocida y permitida para el rol (R7); si
no, `/`. Logout y expiración usan `replace` para que Atrás no muestre contenido protegido.

### 8. Diseño

Tokens: `--color-bg` crema, `--color-primary` azul oscuro, `--color-accent` celeste, más
estados (error/foco). Layout: barra superior + navegación lateral que colapsa en menú
(botón con `aria-expanded`) bajo 768 px. Foco visible, `aria-live` para errores, labels
asociados, orden de tabulación lógico.

### 9. Plan de pruebas (mapeado a la spec vigente)

| Área | Tipo | FR / US / SC |
|---|---|---|
| Login válido → `/me` → área privada | integración (MSW) | FR-001–FR-003, FR-005, FR-009, FR-010; US1.1; SC-001 |
| Credenciales inválidas, campos vacíos, doble envío, red y 5xx en login, mostrar/ocultar contraseña | integración | FR-001, FR-002, FR-005–FR-008; US1.2–US1.7; SC-004 |
| Zona horaria: alias y 422 por `timezone` | unidad + integración | FR-003, FR-004; Edge Cases |
| `/me` 404, rol desconocido, `is_active=false`, 401, red/5xx tras login | integración | FR-011–FR-013; US3.5 |
| Expiración por `expires_at` (timers falsos), 401 en uso, 401 concurrentes, 403 y red | unidad + integración | FR-014–FR-018; US2.3–US2.6; SC-003 |
| Recarga/restauración, datos corruptos, red/5xx en `/me` + Reintentar | integración | FR-019, FR-019a, FR-019b, FR-022; US2.2, US2.8, US4.4 |
| Respuesta tardía tras logout / login posterior | unidad (máquina) | FR-019c |
| Acceso por URL sin sesión, retorno a la ruta pedida, login con sesión vigente | integración | FR-021–FR-023; US2.1, US2.7; SC-002 |
| `returnTo` seguro | unidad | FR-021; R7 |
| Logout, Atrás tras logout y tras vencimiento | integración (memory router) | FR-024–FR-026; US4.1, US4.2; SC-008 |
| Navegación por rol, "Próximamente", ruta reservada de gestión | integración | FR-027, FR-027a, FR-028; US3.1–US3.4; SC-006 |
| Interfaz de sesión (snapshot, señal, generación, `requestProtected`) | unidad + integración | FR-015, FR-019c; contrato `session-integration.md` |
| Pestañas: nueva sin sesión / heredada | manual (quickstart) + unidad del storage | US4.5, US4.6 |
| Layout, a11y (axe), teclado, responsive | integración + manual | FR-029–FR-033; US5; SC-007 |
| Ausencia de contraseñas y tokens en storage, consola y logs | auditoría manual | FR-008; SC-005 |

## Project Structure

### Documentation (this feature)

```text
specs/001-acceso-panel/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── apiadmin-auth.md
│   └── ui-routes.md
├── checklists/requirements.md
├── spec.md
└── tasks.md
```

### Source Code (FrontAdmin/)

```text
FrontAdmin/
├── index.html                # entrada nueva de Vite (no la del prototipo)
├── package.json
├── tsconfig.json             # include: src, tests
├── vite.config.ts
├── eslint.config.js          # ignora prototypes/
├── .env.example              # VITE_API_BASE_URL
├── prototypes/legacy/        # prototipo HTML/JS de referencia; fuera del build
├── src/
│   ├── main.tsx
│   ├── app/                  # App, router, providers, destinos
│   ├── config/               # lectura y validación de env
│   ├── api/
│   │   ├── client.ts         # fetch + Bearer + X-Client-Timezone + generación + abort; requestProtected
│   │   ├── errors.ts         # ApiError normalizado
│   │   └── adapters/         # auth.ts, admins.ts (validación de respuestas)
│   ├── session/
│   │   ├── machine.ts        # reducer de estados (puro)
│   │   ├── storage.ts        # sessionStorage + esquema versionado
│   │   ├── timezone.ts       # zona IANA + alias
│   │   └── SessionProvider.tsx  # incluye el snapshot público (data-model §6)
│   ├── routes/               # RequireSession, RequireRole, returnTo
│   ├── pages/                # LoginPage, HomePage, ForbiddenPage, AdminsComingSoonPage, NotFoundPage
│   ├── components/
│   │   ├── layout/           # AppLayout, Header, Nav
│   │   └── form/             # TextField, PasswordField, Button, Alert
│   └── styles/               # tokens.css, global.css
└── tests/
    ├── setup.ts
    ├── msw/                  # handlers de login y /me
    ├── unit/
    └── integration/
```

**Structure Decision**: SPA única en la raíz de `FrontAdmin/`. Sin backend propio (Principio I).
El prototipo queda en `prototypes/legacy/` como referencia, sin importarse desde `src/`.

## Constitution Check (post-diseño)

Re-evaluado tras `research.md`, `data-model.md` y `contracts/`: sin violaciones de diseño. Se
agregaron dependencias mínimas (React Router y Vitest/RTL/MSW/vitest-axe/jsdom/jest-dom, estas
últimas por autorización expresa del solicitante el 2026-10-15),
cada una justificada en `research.md`. Ningún dato del dominio se calcula en el cliente; la
sesión no usa almacenamiento persistente; 403 y red se distinguen de expiración. Quedan abiertos
el registro formal del área C (Principio VIII; excepción autorizada por el solicitante) y P1 (integración real).

## Complexity Tracking

Excepción registrada: las herramientas de testing se incorporan por autorización expresa del
solicitante del proyecto (2026-10-15) sin el registro formal de validación del responsable del
área C. No se altera el Principio VIII. Sin otras violaciones que justificar.
