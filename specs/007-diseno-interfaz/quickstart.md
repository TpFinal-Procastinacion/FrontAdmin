# Quickstart: validar la interfaz (007)

Guía de validación reproducible. No contiene código de implementación. **Estado: ninguna verificación visual se ha ejecutado**; todas las filas de la matriz están pendientes.

## Preparación

El Node del proyecto está en `.tools/` (fuera del PATH). En PowerShell, desde la raíz:

```powershell
$env:PATH="$PWD\.tools\node-v24.14.0-win-x64;$env:PATH"
npm run lint; npm run typecheck; npm test; npm run build
```

Línea base histórica (2026-10-16): `lint` y `test` (226) pasan; `typecheck`/`build` fallan por 002 (`adaptTopApps`). Si siguen fallando, el cambio de 007 se valida con `lint` y `test`, y se informa la causa; no se corrige en 007.

Para la revisión manual: `npm run dev` y abrir la URL indicada en Edge o Chrome. Se necesita la variable de API de `.env.example`. Sin API real, usar datos de prueba identificados (MSW de `tests/msw/`) **solo en desarrollo**; no incorporarlos al flujo de producción. Si no hay navegador utilizable, dejar las filas como "pendiente".

## Matriz (pantallas × estados × tamaños)

Tamaños: **320**, **768**, **1440** px y **zoom 200 %** a 1280 px (≈ 640 px). Roles: `Admin` y `SUPERADMIN`.

| Id | Pantalla | Estados / casos | Dependencia | Resultado |
|---|---|---|---|---|
| V-1 | Componentes (login) | reposo, hover, foco, presionado, deshabilitado, `busy` | 001 | Pendiente |
| V-2 | Login | normal, validación por campo, 401, 422, red, sesión expirada, aviso de cierre | 001 | Pendiente |
| V-3 | Formularios | etiqueta, error asociado, foco al primer error, mostrar/ocultar | 001 | Pendiente |
| V-4 | Layout y navegación | `Admin` y `SUPERADMIN`, menú móvil (abrir, Escape, navegar, foco), "Próximamente", activo, 403, 404, error de sesión, usuario con username de 50+ caracteres | 001 | Pendiente |
| V-5 | Contraste y foco | todos los pares de `docs/diseno-interfaz.md`; foco visible en cada control | 001 | Pendiente |
| V-6 | Dashboard | carga, valor, `0`, sin datos, serie vacía, no disponible (M3/M5), error, desactualizado, filtro inválido/pendiente con y sin resultado previo, etiquetas largas, cifras ≥ 1 000 000, tabla ancha | 002 cerrada | Pendiente de revisión manual (pantalla implementada) |
| V-7 | Perfil y gestión de admins | formularios, tabla, diálogo de eliminar y restablecer, resultado incierto | 005 / 006 implementadas | Pendiente de revisión manual (pantalla implementada) |
| V-8 | Regresión funcional | acceso por rol, redirección a login, expiración, logout, acciones principales | 001 | Pendiente |

## Pasos por revisión (por cada fila y tamaño)

1. **Desbordamiento**: no hay barra de desplazamiento horizontal de página; si una tabla se desplaza, ocurre solo en su contenedor y hay indicio visible.
2. **Teclado**: recorrer con Tab/Mayús+Tab; el foco es visible y sigue el orden visual; el enlace "Saltar al contenido" funciona; Escape cierra el menú y los diálogos y devuelve el foco.
3. **Zoom 200 %** y texto ampliado: nada se solapa ni se pierde.
4. **Estados sin color**: ver la pantalla en escala de grises (filtro del navegador o del sistema) y distinguir los 8 estados por icono y texto.
5. **Contraste**: comprobar con las herramientas del navegador los pares de `docs/diseno-interfaz.md`.
6. **Movimiento**: activar "reducir movimiento" en el sistema; no debe quedar desplazamiento ni escala.
7. **Contenido largo**: etiquetas largas, números grandes y mensajes extensos envuelven sin cortarse.
8. **Lector de pantalla** (NVDA o Narrator) en login y en un bloque con error: etiquetas, errores asociados y anuncio de estados.

## Automatizadas (complementan, no demuestran conformidad completa)

| Qué | Dónde | Cuándo |
|---|---|---|
| Un `main`, enlace de salto, `aria-current`, "Próximamente" sin enlace, foco del menú, errores asociados, etiquetas, estados por texto y rol | `tests/integration/{a11y,nav-roles,login}.test.tsx` y pruebas de `BlockState` | G2–G4 |
| Pares de tokens ≥ umbral AA (jsdom/axe no calculan contraste) | `tests/unit/token-contrast.test.ts` | G1 |
| `lint`, `typecheck`, `test`, `build` | scripts de `package.json` | Tras cada grupo |

No se agregan pruebas de valores CSS, E2E ni capturas.

## Criterios de salida

SC-001–SC-008 de la spec con evidencia; ninguna fila de V-1–V-8 aplicable queda pendiente; hallazgos registrados con pantalla, requisito y severidad en `checklists/requirements.md` (sección "Auditoría visual"). Las filas bloqueadas (V-6, V-7) se cierran cuando exista la pantalla; mientras tanto **no** se marcan como completadas.


## Ejecución del 2026-10-25

El usuario pidió completar la implementación y usar criterio propio para el diseño; las pruebas reales y la explicación para levantar el sistema se realizan después. No se pidió intervención del usuario para elegir aspectos visuales. Se aplicaron los valores del plan y los comportamientos de sus contratos.

Línea base T002 (ejecutada antes de modificar presentación): typecheck y lint aprobados; suite completa 80 archivos aprobados y 8 suites reales omitidas, 580 pruebas aprobadas y 19 reales omitidas. Se mantuvieron E2E_ALLOW_MUTATIONS=0 y RUN_REAL_DEMOGRAPHICS=0. El fallo histórico de adaptTopApps ya no existe y no requirió corrección por 007.

TDD: los tests de main/salto, severidad de avisos y ayudas fallaron antes de implementar; después pasaron. La lectura inicial de CSS por ?raw no era válida en esta configuración y se corrigió para leer tokens.css directamente desde disco; no se considera aquel fallo de importación evidencia de contraste. Las 31 comprobaciones de pares de texto/componentes, incluido el caso negativo del acento anterior, pasaron contra el CSS real.

| Fila | Evidencia automática disponible | Parte manual |
|---|---|---|
| V-1 | Button busy/deshabilitado, variantes, foco de diálogos, asociación de ayuda/error | Hover, presión y aspecto a los anchos reales: pendiente |
| V-2 | Regresión de login, 401/422/red y expiración; progreso con aria-busy; alert frente a status | Navegador y lector de pantalla: pendiente |
| V-3 | Etiquetas y descripciones compuestas; requisitos visibles; mostrar/ocultar independiente | Operación con lector de pantalla y zoom real: pendiente |
| V-4 | main único, salto que enfoca contenido, navegación activa, destino futuro no activable, menú/Escape; rutas y roles existentes | 320/768/1440px, texto largo y zoom real: pendiente |
| V-5 | 31 casos de contraste sobre tokens; foco definido por token global | Contraste del render final y foco en cada control: pendiente |
| V-6 | Todos los estados de BlockState con texto/icono/rol, cero numérico, aria-busy, tabla equivalente y región de desplazamiento; regresión 002–004 y axe | Cifras extremas, escala de grises y medidas reales: pendiente |
| V-7 | Axe de perfil/administradores, campos y diálogo; tabla/insignias; operaciones 005/006 con mensajes intactos y cierre bloqueado durante escritura | Revisiones visuales de perfil/gestión a todos los tamaños: pendiente |
| V-8 | Suite de acceso, expiración, logout, sesión y operaciones con MSW | Conexión con la API real: pendiente, no sustituida por mocks |

Auditoría visual pendiente: T025/T026/T027/T037/T040/T045/T050. No se ejecutó navegador, zoom, lector de pantalla ni medición física de desbordamiento en este incremento. La matriz V-1–V-8 y los 11 ítems visuales del checklist permanecen abiertos. El checklist del revisor se conserva intacto; este documento registra el alcance automático sin marcarlo como verificación visual.

Hallazgos automáticos y correcciones (no equivalen a una auditoría visual):

| Pantalla / componente | Requisito | Severidad | Resultado |
|---|---|---|---|
| Acento previo | FR-004 | Alta | Se reemplazó celeste de bajo contraste por acento oscuro; prueba de contraste |
| Layout + dashboard/perfil | FR-010 | Media | main único y salto al contenido con prueba de foco |
| Alert / operaciones | FR-003/FR-026 | Media | Icono y etiqueta en DOM; incierto es warning/alert; éxito es success/status |
| Tablas del dashboard y admins | FR-037 | Media | ScrollRegion con nombre y foco, sin cambiar los datos |
| Perfil | FR-035 | Media | Ayudas y errores vinculados; controles de visibilidad independientes |
| Diálogos de 006 | FR-038 | Alta | Modal nativo; foco seguro y retorno, bloqueo pendiente y controles de peligro diferenciados |

No se agregaron fuentes ni recursos remotos ni dependencias. El SHA256 de package.json antes/después de 007 es E99A070EB907B4058AE70C81E482C8C318DBB44E18E7E8CCE9491EE9256CD091: los cambios previos del archivo pertenecen a otras features. La búsqueda en src no encontró colores literales fuera de tokens.css, transition: all, ease-in, fuentes remotas ni bordes laterales gruesos. Los dos únicos estilos en línea restantes son anchos de barras calculados a partir de datos, permitidos por el contrato.

Cierre automático del 2026-10-25: 83 archivos aprobados, 8 suites reales omitidas; **628 pruebas aprobadas y 19 reales omitidas**. Typecheck, lint y build aprobados; Vite compila 185 módulos. Se corrigieron tres expectativas de pruebas de presentación: conteo de regiones de métricas frente a ScrollRegion y severidad warning/alert de resultado incierto. No se cambiaron mensajes ni reglas para hacerlas pasar. Sin .specify/extensions.yml, no hay hooks previos/posteriores que ejecutar.

Estado de tareas: 43/50 completadas, con las siete revisiones manuales T025/T026/T027/T037/T040/T045/T050 abiertas. Las historias de dashboard, perfil y gestión ya no están bloqueadas para implementación; todavía no se presentan como validadas visualmente. Las pruebas reales de 001–006, sus pendientes externos de backend y la preparación del sistema completo siguen en sus respectivas features y en el próximo paso acordado con el usuario.
