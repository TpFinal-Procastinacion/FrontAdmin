# Implementation Plan: Acceso al panel (001-acceso-panel)# Implementation Plan: [FEATURE]



**Branch**: `001-acceso-panel` | **Date**: 2026-10-13 | **Spec**: [spec.md](./spec.md)**Branch**: `[###-feature-name]` | **Date**: [DATE] | **Spec**: [link]



**Input**: Especificación de `specs/001-acceso-panel/spec.md` (v2 + correcciones previas al plan).**Input**: Feature specification from `/specs/[###-feature-name]/spec.md`



## Summary**Note**: This template is filled in by the `/speckit-plan` command; its definition describes the execution workflow.



Construir la base del FrontAdmin: login contra APIAdmin, sesión por pestaña en `sessionStorage`## Summary

con vencimiento por `expires_at`, verificación de perfil con `GET /api/admin/admins/me` antes de

habilitar cualquier contenido protegido, rutas protegidas por rol, layout responsive con[Extract from feature spec: primary requirement + technical approach from research]

navegación y logout local. Enfoque: SPA React + TypeScript con Vite, React Router, una máquina de

estados de sesión explícita con "generación de sesión" para descartar respuestas tardías, un## Technical Context

cliente HTTP único con errores normalizados y adaptadores que validan las respuestas.

<!--

## Technical Context  ACTION REQUIRED: Replace the content in this section with the technical details

  for the project. The structure here is presented in advisory capacity to guide

**Language/Version**: TypeScript 5.x (modo `strict`), Node 24 LTS para tooling (v24.14.0 disponible).  the iteration process.

-->

**Primary Dependencies**: React 18, React DOM, React Router 6 (data router), Vite 5. Sin librería

de componentes UI ni de estado global (ver `research.md` R1–R4).**Language/Version**: [e.g., Python 3.11, Swift 5.9, Rust 1.75 or NEEDS CLARIFICATION]



**Storage**: `sessionStorage` del navegador, una sola clave versionada (`frontadmin.session.v1`).**Primary Dependencies**: [e.g., FastAPI, UIKit, LLVM or NEEDS CLARIFICATION]

Sin `localStorage`, cookies ni IndexedDB.

**Storage**: [if applicable, e.g., PostgreSQL, CoreData, files or N/A]

**Testing**: Vitest + React Testing Library + `@testing-library/user-event` + MSW (unidad e

integración con API simulada) + `vitest-axe` para a11y básica. Pruebas de integración contra**Testing**: [e.g., pytest, XCTest, cargo test or NEEDS CLARIFICATION]

APIAdmin real guiadas por `quickstart.md` (manuales en v1; Playwright diferido, R5).

**Target Platform**: [e.g., Linux server, iOS 15+, WASM or NEEDS CLARIFICATION]

**Target Platform**: Navegadores de escritorio y móviles evergreen (Chrome, Firefox, Edge, Safari

recientes). Anchos de referencia 320, 768 y 1280 px.**Project Type**: [e.g., library/cli/web-service/mobile-app/compiler/desktop-app or NEEDS CLARIFICATION]



**Project Type**: Aplicación web (SPA) que consume APIAdmin; sin backend propio.**Performance Goals**: [domain-specific, e.g., 1000 req/s, 10k lines/sec, 60 fps or NEEDS CLARIFICATION]



**Performance Goals**: Sin metas numéricas en la spec (SC-001 corregido). Guía interna: bundle**Constraints**: [domain-specific, e.g., <200ms p95, <100MB memory, offline-capable or NEEDS CLARIFICATION]

inicial liviano (sin librerías UI) y un único `/me` por restauración.

**Scale/Scope**: [domain-specific, e.g., 10k users, 1M LOC, 50 screens or NEEDS CLARIFICATION]

**Constraints**: No modificar APIAdmin. Token opaco Bearer, sin refresh. Dev server en

`http://localhost:5173` (coincide con `CORS_ALLOW_ORIGINS`). Contraseña nunca persistida.## Constitution Check



**Scale/Scope**: Pocos administradores; 3 pantallas en 001 (Login, Inicio placeholder, Acceso*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

denegado) + layout + estados de sesión.

[Gates determined based on constitution file]

## Constitution Check (pre-diseño)

## Project Structure

*GATE: debe pasar antes de Fase 0. Re-chequeo al final.*

### Documentation (this feature)

| Principio | Evaluación | Estado |

|---|---|---|```text

| I. Frontend consumidor de la API | Solo consume `POST /auth/login` y `GET /admins/me`; ninguna lógica de negocio ni cálculo de roles en el cliente más allá de interpretar `rol`. | ✅ |specs/[###-feature]/

| II. Separación de responsabilidades | Capas: `api/` (HTTP + adaptadores), `session/` (estado), `routes/` (guards), `pages/`/`components/` (UI). | ✅ |├── plan.md              # This file (/speckit-plan command output)

| III. Autenticación propia | Login contra APIAdmin (bcrypt en backend); token opaco; sin Firebase ni refresh. | ✅ |├── research.md          # Phase 0 output (/speckit-plan command)

| IV. Roles | `SUPERADMIN` y `Admin`; rol desconocido o cuenta inactiva → rechazo (FR-011). Gestión de admins queda para 006. | ✅ |├── data-model.md        # Phase 1 output (/speckit-plan command)

| V. Integridad de contratos | Adaptadores validan forma de respuestas; contrato referenciado en `contracts/`. | ✅ |├── quickstart.md        # Phase 1 output (/speckit-plan command)

| VI. Datos sincronizados / sin conexión | Fallo de red ≠ expiración; se conserva credencial y se ofrece reintento (FR-019b). Caché de resultados no aplica a 001. | ✅ |├── contracts/           # Phase 1 output (/speckit-plan command)

| VII. Diseño y accesibilidad | Tokens crema/azul oscuro/celeste, foco visible, teclado, responsive 320–1280. | ✅ |└── tasks.md             # Phase 2 output (/speckit-tasks command - NOT created by /speckit-plan)

| VIII. Verificación y flujo Spec Kit | Pruebas mapeadas a FR (ver Plan de pruebas); framework de testing justificado en R5. | ✅ |```



**Dependencias y condiciones**:### Source Code (repository root)

- **P1 / CORS**: aplicado en APIAdmin para `localhost:5173` y `127.0.0.1:5173` (verificado<!--

  2026-10-13). Es **dependencia de las pruebas de integración**; el origen de producción queda  ACTION REQUIRED: Replace the placeholder tree below with the concrete layout

  pendiente.  for this feature. Delete unused options and expand the chosen structure with

- **D5** (bloquear admin del `.env` en producción): **condición para pasar a producción**,  real paths (e.g., apps/admin, packages/something). The delivered plan must

  responsabilidad de APIAdmin. No bloquea el desarrollo; en desarrollo ese admin recibe 404 en  not include Option labels.

  `/me` y el panel lo rechaza (Q2).-->



## Diseño técnico```text

# [REMOVE IF UNUSED] Option 1: Single project (DEFAULT)

### 1. Build, router, estilos y testssrc/

Vite + React + TS; React Router 6 con `createBrowserRouter`; CSS plano con custom properties├── models/

(`styles/tokens.css`) y CSS Modules por componente; Vitest/RTL/MSW. Justificación en├── services/

`research.md` (R1–R5).├── cli/

└── lib/

### 2. Estructura de carpetas

Ver "Project Structure".tests/

├── contract/

### 3. Estados de sesión├── integration/

`anonymous → authenticating → verifyingProfile → authenticated`, más `recoverableError` y└── unit/

`rejected`. Diagrama, eventos y transiciones en `data-model.md` §1.

# [REMOVE IF UNUSED] Option 2: Web application (when "frontend" + "backend" detected)

### 4. Restauración segura y limpiezabackend/

Al arrancar: leer clave → validar esquema → comprobar `expires_at` → `verifyingProfile` (`/me`).├── src/

Ningún contenido protegido se renderiza hasta `authenticated`. Limpieza total (`removeItem` +│   ├── models/

reset de estado + aborto de requests + incremento de generación) en logout, expiración, 401,│   ├── services/

404 de `/me`, rol desconocido, cuenta inactiva o datos corruptos. Red/5xx en restauración →│   └── api/

`recoverableError` conservando la credencial (FR-019a/b).└── tests/



### 5. Errores centralizados y respuestas tardíasfrontend/

`api/client.ts` normaliza a `ApiError` (`network`, `unauthorized`, `forbidden`, `notFound`,├── src/

`validation`, `server`, `invalidResponse`, `aborted`). Cada request lleva la `generation` vigente│   ├── components/

y un `AbortSignal`; al resolverse, si `generation` cambió se descarta (FR-019c). Taxonomía en│   ├── pages/

`data-model.md` §4.│   └── services/

└── tests/

### 6. Rutas y destino

`/login` (pública), `/` (bienvenida dentro del layout, FR-027a), `/acceso-denegado`, `*` (404). `RequireSession`# [REMOVE IF UNUSED] Option 3: Mobile + API (when "iOS/Android" detected)

protege el layout privado; `RequireRole` por ruta. Retorno post-login solo si `returnTo` es rutaapi/

interna conocida y permitida para el rol (R7); si no, `/`. Logout usa `replace` para que Atrás└── [same as backend above]

no muestre contenido protegido.

ios/ or android/

### 7. Diseño└── [platform-specific structure: feature modules, UI flows, platform tests]

Tokens: `--color-bg` crema, `--color-primary` azul oscuro, `--color-accent` celeste, más```

estados (error/foco). Layout: barra superior + navegación lateral que colapsa en menú

(botón con `aria-expanded`) bajo 768 px. Foco visible, `aria-live` para errores, labels**Structure Decision**: [Document the selected structure and reference the real

asociados, orden de tabulación lógico.directories captured above]



### 8. Plan de pruebas (mapeado a FR)## Complexity Tracking



| Área | Tipo | FR / US |> **Fill ONLY if Constitution Check has violations that must be justified**

|---|---|---|

| Login válido → `/me` → área privada | integración (MSW) | FR-001–FR-009, US1, SC-001 || Violation | Why Needed | Simpler Alternative Rejected Because |

| Credenciales inválidas, 422 de timezone, red caída en login | integración | FR-005–FR-008 ||-----------|------------|-------------------------------------|

| `/me` 404, rol desconocido, `is_active=false` | integración | FR-010–FR-013, Q2 || [e.g., 4th project] | [current need] | [why 3 projects insufficient] |

| Expiración por `expires_at` (timers falsos) y 401 en uso | unidad + integración | FR-014–FR-018 || [e.g., Repository pattern] | [specific problem] | [why direct DB access insufficient] |

| Recarga/restauración, datos corruptos, red/5xx en `/me` + Reintentar | integración | FR-019–FR-019b, US2.2, US2.8 |
| Respuesta tardía tras logout / login posterior | unidad (máquina) | FR-019c |
| Logout + Atrás | integración (memory router) | FR-020–FR-023, US3 |
| Permisos por rol / 403 ≠ expiración | integración | FR-024–FR-027 |
| `returnTo` seguro | unidad | FR-028, R7 |
| Pestañas: nueva sin sesión / heredada | manual (quickstart) + unidad del storage | US4.5, US4.6 |
| a11y (axe), teclado | integración + manual | FR-030–FR-033, SC |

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
└── spec.md
```

### Source Code (FrontAdmin/)

```text
FrontAdmin/
├── index.html
├── package.json
├── tsconfig.json
├── vite.config.ts
├── .env.example              # VITE_API_BASE_URL
├── src/
│   ├── main.tsx
│   ├── app/                  # App, router, providers
│   ├── config/               # lectura y validación de env
│   ├── api/
│   │   ├── client.ts         # fetch + Bearer + generación + abort
│   │   ├── errors.ts         # ApiError normalizado
│   │   └── adapters/         # auth.ts, admins.ts (validación de respuestas)
│   ├── session/
│   │   ├── machine.ts        # reducer de estados (puro)
│   │   ├── storage.ts        # sessionStorage + esquema versionado
│   │   ├── timezone.ts       # zona IANA + alias
│   │   └── SessionProvider.tsx
│   ├── routes/               # RequireSession, RequireRole, returnTo
│   ├── pages/                # LoginPage, HomePage, ForbiddenPage, NotFoundPage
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

## Constitution Check (post-diseño)

Re-evaluado tras `research.md`, `data-model.md` y `contracts/`: sin violaciones. Se agregaron
dependencias mínimas (React Router, MSW, Vitest/RTL), cada una justificada en `research.md`.
Ningún dato del dominio se calcula en el cliente; la sesión no usa almacenamiento persistente;
403 y red se distinguen de expiración. ✅

## Complexity Tracking

Sin violaciones que justificar.
