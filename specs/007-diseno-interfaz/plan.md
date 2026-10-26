# Implementation Plan: Diseño de interfaz de FrontAdmin

**Branch**: `007-diseno-interfaz` (sin rama dedicada; `main`) | **Date**: 2026-10-16 | **Spec**: [spec.md](./spec.md)

**Input**: [spec.md](./spec.md), constitución v0.2.1, `docs/features.md`, specs/planes/contratos de 001–006 y el código actual.

> Feature **transversal** de presentación. No cambia rutas, permisos, sesión, validaciones, llamadas a la API ni semántica de datos. Las decisiones de valores están en [`docs/diseno-interfaz.md`](../../docs/diseno-interfaz.md) (no se repiten aquí).

## Summary

Unificar la apariencia con una fuente única de tokens (`src/styles/tokens.css`) y un conjunto pequeño de componentes compartidos, aplicándolos de forma incremental a lo que existe (login, layout, páginas de estado, bloques del dashboard) y dejando contratos de presentación para lo que aún no existe (perfil, gestión de administradores, gráficos de 003/004). Sin dependencias nuevas: CSS plano (más CSS Modules donde ya se usan), SVG en línea y pila tipográfica del sistema.

## Technical Context

**Language/Version**: TypeScript 5.6, React 18.3, React Router 6.28, Vite 5.4 (Node 24 portable en `.tools/`, fuera de PATH).
**Primary Dependencies**: ninguna nueva. Estilos: `global.css` + `tokens.css` + CSS Modules.
**Storage**: N/A. **Project Type**: SPA web (un solo proyecto).
**Testing**: Vitest (proyectos `unit` e `integration`, jsdom), Testing Library, `vitest-axe`, MSW. Sin E2E ni capturas instalados.
**Target Platform**: navegadores modernos, 320 px a escritorio. Edge y Chrome existen en este equipo (disponibles para la revisión manual).
**Performance Goals**: sin saltos de diseño al cargar bloques; sin animación continua.
**Constraints**: constitución VII/VIII; sin fuentes remotas, modo oscuro ni librerías de UI/animación.
**Scale/Scope**: ~9 pantallas/estados de 001 y 002 hoy; 005 y 006 a futuro.

## Estado real del proyecto (verificado 2026-10-16)

Verificación ejecutada: `npm run lint` pasa; `npm test` pasa (21 archivos, 226 pruebas); **`npm run typecheck` falla** por trabajo en curso de 002 (`tests/unit/analytics-adapters.test.ts` importa `adaptTopApps`, que aún no existe en `src/analytics/adapters.ts`). No es un defecto de 007; bloquea `npm run build` hasta que 002 lo cierre.

| Feature | Estado real | Consecuencia para 007 |
|---|---|---|
| 001 | Implementada (login, sesión, guards, layout, navegación por rol, páginas 403/404/error); validaciones manuales pendientes (`manual-checks.md`) | Se puede aplicar ya |
| 002 | **En curso por otra sesión**: hay `src/analytics/`, `MetricBlock`, `BlockState`, `MetricValue`, `ActivePeriodFilter`, `QueryTimestamp`, `DataFreshnessNotice` y, desde hace minutos, `DataTable`, `HorizontalBarChart` y `DashboardPage`; `tasks.md` dice "ninguna tarea ejecutada" y el código ya existe parcialmente. M3/M5 bloqueadas (P2/P7) | No tocar sus archivos en paralelo; ver "Coordinación" |
| 003, 004 | Solo spec/plan/tasks; sin código | Contrato de presentación; sin implementación |
| 005 | Solo spec/plan/tasks; `/perfil` no tiene ruta (el destino figura "Próximamente") | Contrato de presentación |
| 006 | Solo spec/plan/tasks; `/administradores` muestra `AdminsComingSoonPage` | Contrato de presentación |

### Inventario del frontend

| Elemento | Decisión | Motivo |
|---|---|---|
| `AppLayout` (menú, Escape, cierre al navegar, `aria-expanded/controls`) | **Conservar**; agregar enlace "Saltar al contenido" y `main` único | Ya cumple FR-012/US1.3; hoy cada página renderiza su propio `<main>` |
| `Header` | **Ajustar** a cabecera clara con acción secundaria de cierre | Hoy bloque azul pesado con botones sin estilo propio |
| `Nav` | **Ajustar** (activo con fondo + peso + `aria-current`, ya lo da `NavLink`; "Próximamente" atenuado) | Conservar el texto exacto `X (Próximamente)` en un solo nodo (lo prueban `nav-roles.test.tsx`) |
| `Button` | **Ajustar**: variantes `primary` (defecto), `secondary`, `danger` | Un solo botón; hoy `Reintentar` y `Menú` no usan `.btn` |
| `TextField`, `PasswordField` | **Ajustar** estilos (borde de control, ayuda, error con icono); API intacta | Cumplen asociación `aria-describedby`/`aria-invalid` |
| `Alert` | **Ampliar** `kind` a `error · warning · success · info`, con icono y etiqueta en el DOM | Hoy usa `::before` con "Error: " (contenido CSS poco fiable para tecnologías de asistencia) |
| `BlockState` (002) | **Reutilizar `Alert`** para presentar cada estado, sin cambiar sus mensajes ni su lógica | Hoy son `<p>` sueltos, sin icono ni jerarquía |
| `MetricBlock`, `MetricValue`, `ActivePeriodFilter`, `QueryTimestamp`, `DataFreshnessNotice` (002) | **Ajustar solo estilos** cuando 002 los cierre; quitar `style={{fontSize}}` en `MetricValue` | Propiedad de 002 |
| `HorizontalBarChart`, `DataTable` (002) | Conservar; migrar colores a tokens y añadir contenedor desplazable | Ya definidos por `contracts/dashboard-ui.md` de 002 |
| `DashboardPage` | 002 la compone; 007 solo aporta encabezado de página y rejilla | |
| Páginas 403/404/`SessionError`/`AdminsComingSoon`/`HomePage` | **Unificar** con `StatePage` (título, explicación, acción) | Cada una arma su propio marcado |
| `tokens.css`, `global.css` | **Reorganizar**: tokens completos + estilos base; mover estilos de `.header/.nav/.field/.btn/.alert` a CSS Modules solo si se evita colisión | Ver "Estructura" |

**Faltan**: `StatePage`, `PageHeader`, `Icon` (SVG propio), `Badge`, `ScrollRegion` (contenedor de tabla), `Dialog` de confirmación, enlace de salto, `Select`/selector con estilo común, escala tipográfica, tokens de advertencia/éxito/foco/movimiento y regla `prefers-reduced-motion`.

## Constitution Check

*GATE: pasa antes de la investigación y después del diseño.*

| Principio | Evaluación |
|---|---|
| I–II (frontend consumidor; separación) | Pasa: 007 no toca `src/api`, `src/session`, `src/routes` ni `src/analytics`; solo componentes, estilos y páginas de presentación |
| III–IV (sesión, roles, gestión) | Pasa: la navegación sigue derivando de `destinationsFor`; no se agregan destinos; 007 solo cambia su aspecto |
| V (integridad de analíticas) | Pasa: no se redefinen unidades, períodos ni se calculan porcentajes; el dimensionado de barras es geometría de presentación (como ya fija 002) |
| VI (datos sincronizados) | Pasa: sin persistencia nueva; "Última consulta" y el aviso de 12 h se muestran solo cuando 002 los provee |
| VII (diseño y accesibilidad) | Pasa con nota: "tarjetas redondeadas" se interpreta como superficies con función y radio de 8 px (sin tarjetas decorativas); tokens reutilizables; revisión en PC y móvil planificada |
| VIII (verificación y flujo) | Pasa: se reutilizan las herramientas instaladas; la revisión visual real queda **pendiente** hasta ejecutarla; flujo `specify → plan → tasks` respetado |

Sin violaciones; sin Complexity Tracking. **Re-evaluación tras el diseño**: sin cambios.

## Decisiones técnicas (detalle y alternativas en [research.md](./research.md))

| Id | Decisión |
|---|---|
| D-1 | `tokens.css` es la fuente única; se conservan los nombres existentes y se agregan los nuevos. Valores y contrastes en `docs/diseno-interfaz.md` |
| D-2 | CSS plano para base, layout y formularios (ya existente) y CSS Modules por componente nuevo; sin Tailwind ni CSS-in-JS |
| D-3 | Íconos: un único `Icon.tsx` con SVG en línea (6 glifos: info, advertencia, error, éxito, candado, menú) |
| D-4 | Estados de datos: un solo mapeo `BlockView → Alert/aviso` (tabla en [contracts/ui-components.md](./contracts/ui-components.md)); sin spinner ni animación de carga |
| D-5 | `main` único en `AppLayout` con `id="contenido"` y enlace de salto; las páginas dentro del layout pasan a `section/div` |
| D-6 | Tablas con `ScrollRegion` (`role="region"`, `aria-label`, `tabIndex=0`, sombras de desplazamiento solo CSS); sin conversión a tarjetas en 007 |
| D-7 | Diálogo de confirmación: elemento `<dialog>` modal con foco inicial en la opción segura; se construye **solo cuando 006 lo necesite** (R19 de 006), con este contrato |
| D-8 | Movimiento: solo lo listado en `docs/diseno-interfaz.md`; regla global `prefers-reduced-motion` |
| D-9 | Validación: pruebas de Testing Library/axe existentes ampliadas por comportamiento + revisión manual guiada; una única prueba unitaria de contraste de pares de tokens (jsdom no calcula contraste) |
| D-10 | D-007-3 del spec: aviso de desactualización como **nota por bloque** (propuesta del plan; sin aprobación). D-007-2 (insignias): texto + borde, "SUPERADMIN" e "Inactiva" con etiqueta |

## Estructura

### Documentación

```text
specs/007-diseno-interfaz/
├── spec.md · plan.md · research.md · data-model.md · quickstart.md
├── contracts/ui-components.md
└── checklists/requirements.md
docs/diseno-interfaz.md              # tokens, contraste, movimiento, skills
```

### Código afectado (ruta → cambio)

```text
src/styles/tokens.css                # AJUSTAR: tokens completos (docs/diseno-interfaz.md)
src/styles/global.css                # AJUSTAR: base, tipografía, foco, reduced-motion, layout, nav, header, campos, botones, alertas
src/components/layout/{AppLayout,Header,Nav}.tsx   # AJUSTAR: salto, main único, cabecera, nav activo
src/components/form/{Alert,Button,TextField,PasswordField}.tsx  # AJUSTAR: variantes, icono/etiqueta, ayuda
src/components/ui/Icon.tsx           # NUEVO
src/components/ui/{PageHeader,StatePage,Badge,ScrollRegion}.tsx (+ .module.css)  # NUEVOS, cuando haya un consumidor real
src/pages/{LoginPage,ForbiddenPage,NotFoundPage,SessionErrorPage,AdminsComingSoonPage,HomePage}.tsx  # AJUSTAR: marcado y componentes compartidos
src/pages/DashboardPage.* y src/components/analytics/*   # SOLO ESTILOS, tras la entrega de 002 (coordinado)
src/components/ui/Dialog.tsx         # NUEVO cuando 006 lo requiera (no antes)
tests/unit/token-contrast.test.ts    # NUEVO (un archivo)
tests/integration/{a11y,nav-roles,login}.test.tsx  # AMPLIAR por comportamiento
```

**Structure Decision**: `src/components/ui/` para piezas de presentación nuevas; `components/form/`, `components/layout/` y `components/analytics/` se conservan. No se crea sistema de diseño genérico: un componente nuevo solo se extrae cuando lo usan al menos dos pantallas o cuando una feature lo requiere de forma explícita.

## Layout y accesibilidad (resumen; criterios en la spec)

- **Estructura**: cabecera arriba; ≥ 48rem barra lateral fija de `--nav-width` y contenido de ancho `--content-max`; < 48rem el menú es un *disclosure* bajo la cabecera (botón "Menú" con `aria-expanded`/`aria-controls`). Sin animación; se cierra con Escape, al navegar y devuelve el foco al botón (ya implementado). No es modal: no atrapa el foco.
- **Zoom 200 %**: a 1280 px equivale a 640 px, por lo que se usa el diseño móvil; ningún control depende de alto fijo; texto en `rem`.
- **Métricas**: rejilla `repeat(auto-fit, minmax(min(100%, 20rem), 1fr))` (reemplaza el único punto de corte de 1100 px de 002); gráficos y tablas ocupan la fila completa; orden de lectura = orden del DOM (1 columna a 320 px).
- **Filtros**: dentro del bloque que afectan, apilados (etiqueta encima del control); en ≥ 40rem pueden ir en línea; ancho completo a 320 px.
- **Formularios**: una columna, ancho máximo 32rem; etiqueta visible, ayuda, error con icono y `aria-describedby`; foco al primer error (login ya lo hace).
- **Tablas anchas**: `ScrollRegion` con nombre accesible, foco por teclado y sombra lateral que indica más contenido; la página nunca se desplaza horizontalmente.
- **Contenido extenso**: `overflow-wrap: anywhere` en etiquetas y valores (ya presente); cifras con `font-variant-numeric: tabular-nums`; mensajes crecen en alto.
- **Foco**: `--focus-ring` global, también en el contenedor de tabla; objetivos ≥ `--target-min` en controles principales.
- **No ocultar información**: ningún texto necesario se recorta ni se oculta en móvil.

## Presentación de analíticas

Los tipos de visualización siguen lo ya fijado: número (M1/M2), barras horizontales + tabla (M4, TC3 estados de tarea, distribuciones de 004), barras mensuales + tabla (M5 futuro). 007 no cambia el tipo ni agrega biblioteca de gráficos. Los 8 estados, su icono, etiqueta y rol están en [contracts/ui-components.md](./contracts/ui-components.md). Unidades, períodos, subtítulos y advertencias vienen de cada spec; "Última consulta" y el aviso de 12 h se muestran solo si el bloque los provee. Sin datos inventados, sin porcentajes calculados en el panel y sin indicador de actualización propio.

## Orden de implementación y dependencias

| # | Grupo | Depende de | Notas |
|---|---|---|---|
| G1 | Tokens y estilos base (`tokens.css`, `global.css`, reduced-motion) | 001 (existente) | No toca archivos de 002; los estilos de 002 que usan `--color-border` para campos se migran en G4 |
| G2 | Componentes compartidos (`Icon`, `Alert`, `Button`, campos, `StatePage`, `PageHeader`, `Badge`) y layout (salto, `main`, cabecera, nav) | G1; 001 | `HomePage`/`DashboardPage` deben quedar sin `<main>` propio junto al cambio de `AppLayout` |
| G3 | Pantallas de 001: login y páginas de estado | G2; 001 | Textos y comportamientos intactos |
| G4 | Dashboard: `BlockState`→`Alert`, `MetricBlock`, filtros, tabla/gráficos, rejilla | G2; **002 cerrada o coordinada** | Solo estilos y marcado de presentación |
| G5 | Perfil (005) | G2; 005 implementada | Aplica contrato; sin lógica |
| G6 | Gestión de administradores (006): tabla, formularios, insignias, `Dialog` | G2, G3; 006 implementada | `Dialog` se crea aquí |
| G7 | 003/004: reutilizan G4 | 003/004 implementadas | Sin trabajo propio de 007 salvo revisión |
| G8 | Revisión visual y regresión funcional | G3 (siempre); G4–G7 según existan | Ver quickstart |

**Alcance implementable ahora**: G1, G2, G3 y la parte de G8 correspondiente. **Bloqueado**: G4 hasta que 002 estabilice sus componentes (hoy en edición); G5, G6, G7 hasta que existan sus pantallas. Sus requisitos de presentación quedan definidos, **no validados**.

### Coordinación y defectos funcionales

- 002 modifica hoy `src/components/analytics/*`, `src/pages/DashboardPage.*`, `src/app/router.tsx` y `src/api/client.ts`. 007 **no toca** esos archivos hasta acordarlo; G1–G3 solo editan `styles/`, `components/layout|form|ui`, y las páginas de 001. Antes de empezar G2, confirmar que nadie más edite `global.css`, `tokens.css` ni `Alert/Button`.
- Si un cambio de presentación exige cambiar `AppLayout` y a la vez 002 cambia `router.tsx`, se hace en commits separados.
- Defectos detectados (no se ocultan con estilos):
  | Hallazgo | Feature | Impacto |
  |---|---|---|
  | `typecheck`/`build` fallan por `adaptTopApps` inexistente | 002 | Bloquea `npm run build` mientras 002 esté a medias |
  | `.alert--error::before` inyecta "Error: " y `TextField` también antepone "Error:" | 001 | Se resuelve en G2 (etiqueta real en el DOM); verificar pruebas que lean texto de alertas |
  | `MetricBlock` no compone `QueryTimestamp`; `DashboardPage` aún no compone bloques | 002 | La nota de desactualización con fecha original depende de que 002 los integre |
  | `001/manual-checks.md` con verificaciones de navegador pendientes | 001 | La revisión visual de 007 no las sustituye |

## Validación proporcional

Matriz completa y pasos en [quickstart.md](./quickstart.md). Resumen: controles existentes (`lint`, `typecheck`, `test`, `build`) tras cada grupo; pruebas por comportamiento (rol, sesión, foco del menú, asociación de errores, etiquetas, estados) con Testing Library/`vitest-axe`; una prueba unitaria de contraste de pares de tokens; revisión manual a 320/768/1440 px y zoom 200 % en Edge/Chrome. Las pruebas automáticas **complementan** la revisión manual y no prueban conformidad total. **Ninguna pantalla se ha revisado visualmente en esta fase.**

## Trazabilidad requisitos → validación

| Requisitos | Cobertura | Verificación |
|---|---|---|
| FR-001–FR-008 (visual, tokens) | G1, G2 | Revisión manual; prueba de contraste (D-9); auditoría Impeccable-like con checklist |
| FR-010–FR-013 (estructura) | G2 | `nav-roles` y `a11y` ampliadas (un `main`, enlace de salto, `aria-current`); manual |
| FR-020–FR-027 (estados) | G2, G4 | Pruebas de `BlockState` por estado (texto + rol); manual en escala de grises (SC-003) |
| FR-030–FR-034 (dashboard) | G4 | Pruebas existentes de 002 + manual con datos de prueba; 320 px |
| FR-035–FR-039 (formularios, tablas, diálogos) | G2, G5, G6 | Pruebas de asociación de errores y foco; manual con teclado |
| FR-040–FR-044 (movimiento) | G1, G2 | Revisión de CSS (lista cerrada de transiciones) + manual con movimiento reducido |
| FR-045–FR-049 (accesibilidad/responsive) | Todos | axe + manual: 320 px, 200 %, teclado, lector de pantalla |
| FR-050, SC-006 | G8 | Checklist de auditoría de `checklists/requirements.md` |
| SC-001–SC-008 | G8 | Matriz del quickstart; SC-008 por `package.json` sin cambios |

## Riesgos

- Edición concurrente de archivos de 002 (mitigado por la coordinación anterior).
- Cambiar `Alert` puede romper pruebas que dependan del texto exacto; se revisan junto al cambio.
- La revisión manual no está hecha; sin ella no se puede cerrar SC-001–SC-005.

## Coordinación y actualización del 2026-10-25 (implementación)

Este registro reemplaza las condiciones históricas del 2026-10-16 a efectos de ejecutar 007. La secuencia de trabajo de esta sesión ya entregó 002–006; el usuario pidió expresamente implementar 007, autorizó usar criterio propio para el diseño y reservó las pruebas reales/revisión posterior para cuando esté disponible. No hay un trabajo delegado de 002 en ejecución en esta sesión. Las ediciones de estilos/componentes se hicieron de forma secuencial con un único responsable, sin modificar router, cliente, sesión, permisos, adaptadores ni estado de analíticas.

| Dependencia | Evidencia actual | Decisión |
|---|---|---|
| 002 | Dashboard compuesto, adaptTopApps existente; typecheck inicial en verde | Se habilitan T028–T036 para presentación; T037 requiere revisión visual posterior |
| 003/004 | Bloques, tablas y barras implementados; métricas pendientes de contrato siguen bloqueadas por sus features | Se extienden los mismos componentes visuales sin habilitar métricas |
| 005 | ProfilePage y formularios entregados y probados en la base | Se habilitan T038/T039; T040 sigue manual |
| 006 | AdminsPage y diálogo accesible entregados en esta sesión | Se habilitan T041–T044; T045 sigue manual |
| G1/G2 compartidos | tokens/global, Alert/Button, layout existentes; un único editor en esta ejecución | Aplicación conjunta con regresión funcional |

Riesgo G2 detectado por búsqueda en las pruebas: login, logout, expiry, restore, profile, profile-page, profile-secrets, profile-matrix-cleanup, analytics-session, dashboard, analytics-a11y, demo-session/states/unavailable, admins-management/states, nav-roles y a11y leen avisos, errores o regiones. Se agregaron pruebas de asociación de ayuda/error y de main/salto; las pruebas que contaban regiones se restringieron a secciones de métricas y comprobaron aparte los contenedores de tablas. El resultado incierto del perfil pasó de status a alert por el contrato warning, manteniendo el mismo mensaje y foco.

Decisiones de integración: un único Dialog en components/Dialog.tsx, ahora con dialog/showModal nativo y su gestión de cierre pendiente de 006 conservada; components/ui/Dialog.tsx lo reexporta. Cuando jsdom no implementa showModal se utiliza open para probar roles/foco sin incorporar una dependencia. La confirmación peligrosa sigue enfocando Cancelar y no admite cierre durante una operación. La lista de administradores usa una tabla accesible en ScrollRegion, con insignias de texto para rol/estado. El resto de las operaciones y sus cuerpos no cambian.

Pruebas adicionales por comportamiento: tests/integration/design-system.test.tsx y design-block-states.test.tsx complementan las ampliaciones de login, nav-roles, a11y y los tests de 005/006. La prueba unitaria de contraste lee el archivo de tokens con node:fs: la configuración de Vitest deshabilita la transformación de CSS y no debe tomarse su importación CSS como evidencia de contraste.

No se incorporaron las skills externas mencionadas en las referencias del diseño ni se consultaron nuevamente sus sitios: se implementa el contrato local. No se agregaron dependencias. Las decisiones visuales siguen siendo ajustables, sin presentarlas como códigos de marca ratificados por el equipo.
