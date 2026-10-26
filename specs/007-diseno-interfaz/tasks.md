# Tasks: Diseño de interfaz de FrontAdmin

**Input**: [spec.md](./spec.md), [plan.md](./plan.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/ui-components.md](./contracts/ui-components.md), [quickstart.md](./quickstart.md), [docs/diseno-interfaz.md](../../docs/diseno-interfaz.md)

**Estado (2026-10-25)**: implementación entregada; 43/50 tareas completadas. T025/T026/T027/T037/T040/T045/T050 permanecen pendientes de revisión manual/visual por indicación del usuario. Los bloqueos históricos de 002/005/006 se revalidaron y ya permiten implementar US3–US5; evidencia y coordinación en plan.md y quickstart.md.

**Tests**: el plan (D-9) pide pruebas por comportamiento y una prueba de contraste de tokens; se incluyen solo esas. Sin pruebas de valores CSS, E2E ni capturas.

**Formato**: `- [ ] ID [P] [US] Descripción con ruta`. `[P]` = archivos distintos y sin dependencia pendiente. Las dependencias históricas se comprobaron antes de implementar; el registro actual se encuentra en plan.md, sección Coordinación y actualización del 2026-10-25.

## Reglas para todas las tareas

- Solo presentación: no modificar `src/api`, `src/session`, `src/routes`, `src/analytics`, `src/app/destinations.ts` ni textos funcionales de 001–006.
- No agregar dependencias, fuentes remotas, modo oscuro ni librerías de animación.
- Tokens y contraste solo en `src/styles/tokens.css` y `docs/diseno-interfaz.md` (actualizar ambos en el mismo cambio).
- Node: `$env:PATH="$PWD\.tools\node-v24.14.0-win-x64;$env:PATH"`. Línea base actual: lint, typecheck y 580 pruebas aprobadas; el defecto histórico de adaptTopApps ya no existe. No se corrigió lógica de 002 en 007.
- No editar `src/components/analytics/*`, `src/pages/DashboardPage.*`, `src/app/router.tsx` ni `src/api/client.ts` sin coordinar con 002.

---

## Phase 1: Setup

- [X] T001 Confirmar con quien trabaja en 002 que nadie edita `src/styles/tokens.css`, `src/styles/global.css`, `src/components/form/{Alert,Button}.tsx` ni `src/components/layout/*`; anotar el resultado en `specs/007-diseno-interfaz/plan.md` (sección "Coordinación")
- [X] T002 Registrar la línea base (`npm run lint`, `npm test`, `npm run typecheck`) en `specs/007-diseno-interfaz/quickstart.md` con fecha y resultado actuales
- [X] T003 [P] Buscar en `tests/integration/*.test.tsx` las pruebas que leen texto de alertas, "Error:" o `main`, y listarlas en `specs/007-diseno-interfaz/plan.md` como riesgo de G2

---

## Phase 2: Foundational (bloquea todas las historias)

**Objetivo**: tokens, estilos base y componentes compartidos (G1 y G2 del plan).

- [X] T004 Reescribir `src/styles/tokens.css` con todos los tokens de `docs/diseno-interfaz.md` (colores, texto, espacio, forma, elevación, foco, movimiento, layout), conservando los nombres existentes; `--color-accent` pasa a `#0b6b80`
- [X] T005 [P] Crear `tests/unit/token-contrast.test.ts` que lea `src/styles/tokens.css` y compruebe que los pares de la tabla de contraste cumplen 4,5:1 (texto) o 3:1 (componentes); incluir la comprobación del acento anterior como caso negativo documentado
- [X] T006 Actualizar `src/styles/global.css`: tipografía y escala (`--text-*`), `--focus-ring` global, `tabular-nums` en cifras, `overflow-wrap`, tamaños mínimos de controles, y bloque `@media (prefers-reduced-motion: reduce)` que anula transiciones y escalas; sin `transition: all`
- [X] T007 [P] Crear `src/components/ui/Icon.tsx` con SVG en línea (`info`, `warning`, `error`, `success`, `lock`, `menu`), `aria-hidden`, un solo trazo
- [X] T008 Ampliar `src/components/form/Button.tsx` con `variant` (`primary` por defecto, `secondary`, `danger`) y estilos en `global.css` (hover, foco, presionado `scale(0.98)`, deshabilitado sin `opacity`, `busy` con `aria-busy`)
- [X] T009 Ampliar `src/components/form/Alert.tsx` a `kind`: `error | warning | success | info`, con icono y etiqueta ("Error", "Aviso", "Éxito", "Información") en el DOM y `action` opcional; roles según `contracts/ui-components.md`; eliminar el `::before "Error: "` de `global.css`
- [X] T010 [P] Actualizar `src/components/form/TextField.tsx` y `src/components/form/PasswordField.tsx`: `hint` opcional vinculado por `aria-describedby`, borde `--color-border-control`, error con icono y texto `Error: …`; API existente intacta
- [X] T011 [P] Crear `src/components/ui/PageHeader.tsx` y `src/components/ui/PageHeader.module.css` (un `h1`, descripción ≤ `--measure`, acciones a la derecha en ≥ 40rem)
- [X] T012 [P] Crear `src/components/ui/StatePage.tsx` y `src/components/ui/StatePage.module.css` (título, explicación, acción de salida)
- [X] T013 Ejecutar `npm run lint` y `npm test`; corregir las pruebas que dependan del texto o marcado de `Alert`/campos sin cambiar los mensajes funcionales

**Checkpoint**: base lista; las historias pueden avanzar.

---

## Phase 3: User Story 1 - Estructura general (P1) 🎯 MVP

**Meta**: navegación, encabezado y contenido estables en PC y móvil.

**Prueba independiente**: recorrer las rutas disponibles a 320, 768 y 1440 px con ambos roles.

- [X] T014 [P] [US1] Ampliar `tests/integration/nav-roles.test.tsx` y `tests/integration/a11y.test.tsx`: un solo `main`, enlace "Saltar al contenido", `aria-current="page"` en el destino activo, "Próximamente" sin enlace con texto único `X (Próximamente)`, foco devuelto al botón "Menú" con Escape
- [X] T015 [US1] Modificar `src/components/layout/AppLayout.tsx`: enlace "Saltar al contenido" como primer foco, `<main id="contenido" tabIndex={-1}>` único alrededor del `Outlet`, ancho máximo `--content-max`
- [X] T016 [US1] Quitar el `<main>` propio de las páginas dentro del layout (`src/pages/HomePage.tsx`, `src/pages/ForbiddenPage.tsx`, `src/pages/AdminsComingSoonPage.tsx`) sustituyéndolo por `div`/`section`; coordinar `src/pages/DashboardPage.tsx` con 002 y no editarlo aquí
- [X] T017 [US1] Modificar `src/components/layout/Header.tsx`: cabecera clara, botón "Menú" con `Icon`, usuario · rol con envoltura, "Cerrar sesión" como `Button` `secondary`; conservar el logout local
- [X] T018 [US1] Modificar `src/components/layout/Nav.tsx` y los estilos de `global.css`: activo con fondo `--color-accent-soft` y peso 600 (sin borde lateral grueso), destino no disponible atenuado con contraste suficiente, objetivos ≥ 44 px
- [X] T019 [US1] Aplicar en `global.css` el punto de corte `48rem`: barra lateral de `--nav-width` o menú desplegable bajo la cabecera, sin animación; sin desplazamiento horizontal de página
- [X] T020 [US1] Usar `PageHeader` en `src/pages/AdminsComingSoonPage.tsx` y `src/pages/HomePage.tsx` (si sigue en uso) sin cambiar sus textos

**Checkpoint**: US1 verificable (quickstart V-4).

---

## Phase 4: User Story 2 - Acceso y estados de sesión (P1)

**Meta**: login y páginas de estado claros y consistentes.

**Prueba independiente**: login válido, 401, 422, red, sesión expirada, 403, 404 y error de sesión con teclado y lector de pantalla.

- [X] T021 [P] [US2] Ampliar `tests/integration/login.test.tsx`: error de campo asociado (`aria-invalid`, `aria-describedby`), foco al primer campo con error, botón deshabilitado con texto de progreso, aviso de expiración distinto del error de credenciales (roles `status` y `alert`)
- [X] T022 [US2] Modificar `src/pages/LoginPage.tsx`: columna ≤ 26rem, `Alert` `info` para expiración/cierre y `error` para fallos, textos de `LOGIN_ERROR_MESSAGES`/`NOTICE_MESSAGES` intactos
- [X] T023 [P] [US2] Migrar `src/pages/ForbiddenPage.tsx`, `src/pages/NotFoundPage.tsx` y `src/pages/SessionErrorPage.tsx` a `StatePage` (las dos últimas conservan su propio `<main>` por estar fuera del layout); `SessionErrorPage` usa `Button` `primary` y `secondary`
- [X] T024 [US2] Revisar `src/main.tsx` (pantalla de error de configuración) para usar `StatePage`/tokens sin alterar su mensaje

**Checkpoint**: US2 verificable (quickstart V-1, V-2, V-3).

---

## Phase 5: User Story 6 - Responsive y accesibilidad (P1)

**Meta**: foco, teclado, zoom, contraste y movimiento reducido en lo ya aplicado.

**Prueba independiente**: auditoría a 320 px, zoom 200 %, solo teclado y movimiento reducido en lo de US1 y US2.

- [ ] T025 [US6] Ejecutar `npm run dev` y revisar V-1 a V-5 y V-8 del `quickstart.md` en Edge o Chrome a 320, 768, 1440 px y zoom 200 % con roles `Admin` y `SUPERADMIN` (datos de prueba identificados, solo en desarrollo); registrar resultados reales en `quickstart.md` (si no hay navegador, dejar "Pendiente")
- [ ] T026 [US6] Verificar con teclado, escala de grises y movimiento reducido las pantallas de US1/US2; corregir hallazgos en `global.css` y componentes afectados
- [ ] T027 [US6] Registrar los hallazgos con pantalla, requisito y severidad en la sección "Auditoría visual" de `specs/007-diseno-interfaz/checklists/requirements.md`, marcando solo lo realmente comprobado

---

## Phase 6: User Story 3 - Dashboard (P1) — dependencia revalidada

**Condición**: 002 estabilizada y typecheck inicial en verde el 2026-10-25; T001 coordinada con la secuencia local de implementación. Solo cambios de presentación.

**Meta**: métricas, filtros, gráficos y estados legibles y distinguibles.

**Prueba independiente**: forzar cada estado de la tabla de `data-model.md` en cada bloque habilitado, a 320 px.

- [X] T028 [P] [US3] **Dependencia verificada (002)** Ampliar las pruebas de `BlockState` (en `tests/integration/dashboard.test.tsx`): cada estado de `data-model.md` con su texto, rol e icono; el `0` se ve como número y no como "Sin datos"
- [X] T029 [US3] **Dependencia verificada (002)** Modificar `src/components/analytics/BlockState.tsx` para presentar cada estado con `Alert` (o las variantes `neutral`/`locked`) sin cambiar mensajes ni lógica; "No disponible" con candado y fondo `--color-surface-sunken`
- [X] T030 [P] [US3] **Dependencia verificada (002)** Modificar `src/components/analytics/MetricBlock.tsx` y `MetricBlock.module.css`: superficie con borde, sin sombra ni tarjetas anidadas, `aria-busy` en carga, espacio reservado; reemplazar el estilo propio del botón "Reintentar" por `Button` `secondary`
- [X] T031 [P] [US3] **Dependencia verificada (002)** Modificar `src/components/analytics/MetricValue.tsx`: quitar `style={{fontSize}}` y usar `--text-metric` y `tabular-nums` desde CSS Module
- [X] T032 [P] [US3] **Dependencia verificada (002)** Modificar `src/components/analytics/ActivePeriodFilter.module.css`: borde `--color-border-control`, alto ≥ 44 px, etiqueta visible, error con icono; selector deshabilitado y asociado a la explicación en bloques bloqueados
- [X] T033 [P] [US3] **Dependencia verificada (002)** Modificar `src/components/analytics/HorizontalBarChart.module.css` y `DataTable.module.css`: relleno `--color-accent`, valores visibles, tabla dentro de `ScrollRegion`
- [X] T034 [US3] **Dependencia verificada (002)** Crear `src/components/ui/ScrollRegion.tsx` y `ScrollRegion.module.css` (`role="region"`, `aria-label`, `tabIndex=0`, `overflow-x: auto`, sombras laterales solo CSS) y usarlo en `DataTable`
- [X] T035 [US3] **Dependencia verificada (002)** Modificar `src/pages/DashboardPage.module.css` y su encabezado con `PageHeader`: rejilla `repeat(auto-fit, minmax(min(100%, 20rem), 1fr))` en lugar del punto de corte de 1100 px; gráficos y tablas a ancho completo
- [X] T036 [P] [US3] **Dependencia verificada (002)** Estilizar `QueryTimestamp.module.css` y `DataFreshnessNotice.tsx` como texto secundario discreto; nota de desactualización por bloque con fecha y hora originales (depende de que 002 integre `QueryTimestamp`)
- [ ] T037 [US3] **Dependencia verificada (002)** Revisar V-6 del `quickstart.md` (etiquetas largas, cifras ≥ 1 000 000, tabla ancha, escala de grises, 320 px y zoom 200 %) y registrar el resultado

---

## Phase 7: User Story 4 - Perfil (P2) — dependencia revalidada

**Condición**: 005 implementada (`/perfil` con `ProfilePage`), verificada el 2026-10-25.

**Prueba independiente**: formularios con datos válidos, inválidos, 403 de §3.4 y error de red.

- [X] T038 [US4] **Dependencia verificada (005)** Aplicar `contracts/ui-components.md` §2.4 en `src/pages/ProfilePage.tsx` y `src/components/` de 005: `PageHeader`, datos como pares etiqueta–valor, secciones con `h2`, formularios ≤ 32rem, un botón primario por formulario, resultado en `Alert` junto a la acción; sin tocar validaciones ni textos
- [X] T039 [P] [US4] **Dependencia verificada (005)** Verificar que cada campo de contraseña tiene etiqueta, mostrar/ocultar independiente, requisitos como ayuda visible y errores asociados; ampliar `tests/integration/profile.test.tsx` por comportamiento
- [ ] T040 [US4] **Dependencia verificada (005)** Revisar V-7 (parte de perfil) del `quickstart.md` y registrar resultado

---

## Phase 8: User Story 5 - Gestión de administradores (P2) — dependencia revalidada

**Condición**: 006 implementada con AdminsPage y operaciones propias, verificada el 2026-10-25.

**Prueba independiente**: lista, crear, editar, restablecer y eliminar a 320 px y con teclado.

- [X] T041 [P] [US5] **Dependencia verificada (006)** Crear `src/components/ui/Badge.tsx` (texto + borde; rol y estado activa/inactiva) y `Badge.module.css`
- [X] T042 [P] [US5] **Dependencia verificada (006)** Crear `src/components/ui/Dialog.tsx` y `Dialog.module.css` con `<dialog>` modal: título, cuenta afectada, consecuencia, foco inicial en "Cancelar", Escape cancela, retorno del foco al disparador, entrada 180 ms sin movimiento con `prefers-reduced-motion`; coordinar con R19 de `specs/006-gestion-admins/`
- [X] T043 [US5] **Dependencia verificada (006)** Aplicar `contracts/ui-components.md` §2.5 a `src/pages/AdminsPage.tsx` y `src/admins/components/*`: `PageHeader` con acción primaria, tabla en `ScrollRegion`, `Badge`, `Dialog` con botón `danger`, resultado incierto con `Alert` `warning`
- [X] T044 [P] [US5] **Dependencia verificada (006)** Ampliar las pruebas de 006 por comportamiento: foco inicial seguro y retorno del foco del diálogo, resultado por `role` y texto, sin información solo por color
- [ ] T045 [US5] **Dependencia verificada (006)** Revisar V-7 (parte de gestión) del `quickstart.md` y registrar resultado

---

## Phase 9: Polish y cierre

- [X] T046 Ejecutar `npm run lint`, `npm run typecheck`, `npm test` y `npm run build`; si el `typecheck` sigue fallando por 002, informarlo sin corregirlo
- [X] T047 [P] Confirmar que `package.json` no cambió (SC-008) y que no hay fuentes ni recursos remotos en `index.html`, `src/` ni estilos
- [X] T048 [P] Buscar en `src/` usos de `transition: all`, `ease-in`, `border-left` grueso de color, `style={{` con valores de diseño y literales de color fuera de `tokens.css`; corregirlos
- [X] T049 Actualizar `docs/diseno-interfaz.md`, `docs/features.md` y la sección "Documentación" de `README.md` con lo realmente implementado; marcar en `quickstart.md` cada fila solo con evidencia
- [ ] T050 Completar la auditoría final de `specs/007-diseno-interfaz/checklists/requirements.md`: dejar sin marcar lo no comprobado y listar las historias bloqueadas (US3, US4, US5) con su condición

---

## Dependencias y orden

- Phase 1 → Phase 2 → US1 y US2 (pueden avanzar en paralelo tras T015–T016 si no comparten archivos) → US6 → Polish.
- US3, US4 y US5 dependen de Phase 2 **y** de sus features (002, 005, 006); no bloquean el cierre de US1, US2 y US6.
- Dentro de Phase 2: T004 → T006 → (T007, T008, T009) → T010–T012 → T013. T005 solo depende de T004.
- T034 precede a T033 (el contenedor se usa en la tabla); T042 y T041 preceden a T043.

## Paralelo (ejemplos)

- Tras T004: T005, T007 y T010–T012 en paralelo (archivos distintos).
- US1/US2: T014 y T021 (pruebas) en paralelo; T023 en paralelo con T017–T018.
- US3 (cuando se desbloquee): T030, T031, T032, T033 y T036 en paralelo.

## Estrategia

- **MVP**: Phase 1 + Phase 2 + US1 (T001–T020). Luego US2 y US6 para cerrar lo implementable hoy.
- Entrega incremental: cada fase deja `lint` y `test` en verde; las fases bloqueadas se retoman cuando su feature esté implementada.
- Las historias US3–US5 definen su presentación pero **no se marcan validadas** hasta ejecutar su revisión real.
