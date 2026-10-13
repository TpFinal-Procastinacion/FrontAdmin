# Implementation Plan: Analíticas de Actividad y Uso

**Feature activo**: 002-analiticas-actividad | **Fecha**: 2026-10-13 | **Spec**: [spec.md](./spec.md)
**Área responsable**: C — Notificaciones + Admin.
**Rama Git observada**: main. El identificador devuelto por setup-plan es el contexto del feature;
no se creó ni se cambió una rama Git.
**Estado**: diseño de entrega parcial; pendiente de implementación y validación real.
**Input**: spec vigente y solicitud del usuario del 2026-10-13 para ejecutar /speckit.plan,
permitiendo planificar las partes independientes con métricas bloqueadas.

## Summary

Extender la SPA React + TypeScript prevista en 001 con un dashboard en /, sección «Actividad y uso»,
para Admin y SUPERADMIN. M1, M2 y M4 consultan APIAdmin/FastApi por el cliente protegido de 001.
M3 y M5 permanecen visibles como «No disponible por ahora», con explicación y sin consultas,
valores ni controles operables, hasta verificar P2 y P7 respectivamente.

El diseño usa bloques independientes, adaptadores de respuestas en ejecución, Context + reducer
y un coordinador de consultas por sesión. Conserva éxitos por filtro solo en memoria y descarta
respuestas obsoletas por sesión, key y requestId. Indicadores para valores únicos; barras
HTML/CSS con tabla accesible para top de apps y, cuando se habilite, registros mensuales.
No se incorporan dependencias de gráficos ni de estado para este alcance.

La entrega de este comando es documental. No crea tasks.md, implementación, correcciones en
APIAdmin/ETL ni pruebas funcionales ejecutadas.

## Revisión previa y fuentes

Se leyeron la spec y checklist de 002, constitution de FrontAdmin v0.2.0, spec/plan/research/modelo
y contratos de 001, docs/features.md, contrato compartido, OpenAPI y el código necesario de
APIAdmin/FastApi (routers, DTOs, servicios, repositorio, main y timezone). También se contrastó la
copia APIAdmin/Api para resolver el estado de CORS, y el prototipo index.html/src de FrontAdmin
(movido el 2026-10-13 a `prototypes/legacy/`, fuera del build; 001 R11).
La constitution raíz disponible es Analitycs/.specify/memory/constitution.md.
No se usa una imagen de marca o un documento ausente como si estuviera disponible.
La comprobación de endpoints en ejecución no se realizó en esta fase.

| Hallazgo | Tratamiento en el diseño |
|---|---|
| Spec 002 vigente sin placeholders, encabezados de plantilla duplicados ni comentarios HTML que oculten contenido | Base válida; no se reescribe |
| Plan 001 con contenido intercalado con plantilla | Saneado el 2026-10-13; su mapeo de pruebas se corrigió contra la spec vigente |
| Q1 registros calendario; Q2 promedio top5; Q3 memoria; Q4 fórmula/alcance M3; Q5 sin serie de activos | Decisiones de negocio confirmadas, conservadas |
| Q6 evento Android sin confirmar | No bloquea M2: «actividad registrada por la app», sin afirmar apertura o uso efectivo |
| Checklist 002 condicionaba el cierre a Q6 | Alineado el 2026-10-13: Q6 abierta, no bloqueante, propietario área A — Android |
| Specs 001/002 y features decían CORS aplicado; FastApi no tiene middleware y contrato §13 lo marca pendiente | Corregido en todos los documentos el 2026-10-13: P1 pendiente en FastApi hasta corrección y verificación entre orígenes |
| FR-033 y notas M5 generalizaban la exclusión de hoy, aunque all no acota | Spec y contrato alineados el 2026-10-13 con el comportamiento real; C-M5 queda como confirmación de negocio antes de habilitar M5 |

La descripción M5 no se corrige mediante un recálculo del frontend. all incluye hoy en el código
actual; los rangos acotados usan un límite inclusivo en hoy 00:00 (spec FR-033). Falta que negocio
confirme por escrito si esa regla es la deseada; un cambio sería de APIAdmin. Q1 sobre cohortes
mensuales ya está resuelta y no se reabre.

## Technical Context

**Language/Version**: TypeScript strict y React según baseline de 001. Las referencias previstas
son TypeScript 5.x y React 18; no hay package.json/lockfile de esa SPA para certificar instalación.
Las versiones exactas y Node de tooling se verifican cuando 001 entregue su setup.
**Primary Dependencies**: Vite, React DOM, React Router y CSS Modules de 001. Ninguna dependencia
nueva de runtime; gráficos HTML/CSS propios para dos presentaciones acotadas.
**Storage**: resultados y consultas exclusivamente en memoria por sesión/pestaña. Credenciales
siguen la política sessionStorage de 001; 002 no almacena analíticas allí ni en otro storage.
**Testing**: Vitest, RTL, user-event, MSW y vitest-axe heredados de 001; integración real y revisión
visual/teclado/lector de pantalla manuales. No se incorpora otro framework.
**Target Platform**: navegadores de escritorio y móviles previstos por 001; validación real a
320, 768 y 1280 CSS px. Selector de semana basado en fecha de calendario para soporte uniforme.
**Project Type**: SPA consumidora HTTP, sin backend ni acceso directo a Firestore/PostgreSQL/Redis.
**Performance Goals**: carga independiente y en paralelo; un request vigente por bloque, ninguna
consulta de métricas bloqueadas y ningún request duplicado para la misma key en vuelo.
No se inventa un SLO de latencia ni un tamaño máximo de dataset que no exista en la spec.
**Constraints**: no modificar APIAdmin/ETL, no agregar autenticación, no persistir analíticas,
no simular filtros, no ejecutar ETL, no exponer detalles internos en los textos de UI.
**Scale/Scope**: una página, cinco bloques, tres operativos en la entrega inicial. Top5 tiene
hasta cinco categorías; M5 muestra todos los meses recibidos sin truncar ni inventar buckets.

## Constitution Check — antes del diseño

| Principio | Evidencia/condición prevista | Resultado |
|---|---|---|
| I. Consumidor de API | Cliente de 001, solo cinco GET analíticos; sin SQL/ETL en FrontAdmin | Cumple para planificar |
| II. Responsabilidades | HTTP/sesión de 001; adaptación, coordinación, estado y UI separados | Cumple |
| III. Autenticación propia | Token opaco y cierre global reutilizados; ninguna segunda autenticación | Cumple |
| IV. Roles | Ambos roles ven las mismas métricas; permisos del servidor prevalecen | Cumple |
| V. Integridad | Contratos disponibles; M3/M5 cerradas por defecto; sin cambiar fórmulas ni rellenar ausentes | Cumple condicionado a no habilitar P2/P7 |
| VI. Sincronización y red | Memoria por filtro, borrado por sesión, tres conceptos temporales distintos | Cumple |
| VII. Diseño/a11y | Tokens 001, estados por bloque, tablas, teclado, adaptación desde 320 px | Cumple como diseño; revisión real pendiente |
| VIII. Verificación/flujo | Research y diseño antes de tasks; mocks separados de integración real; herramientas heredadas | Cumple para esta fase; instalación de herramientas de prueba sujeta a G-TEST de 001 |

**Excepción documentada para el alcance parcial**: el TODO de la constitution pide completar
contratos antes de /plan de analíticas y el contrato compartido vincula su cierre final a ajustes
backend. El usuario autorizó explícitamente: «Podés planificar las partes independientes,
identificando las métricas bloqueadas». Esto permite este plan de M1/M2/M4 y estados no
disponibles de M3/M5; no certifica acuerdos entre áreas ni autoriza habilitar cálculos pendientes.
Se conserva la constitution y su condición de borrador. El gate de integración real depende de
001 y P1; el de habilitación M3/M5 depende de sus contratos y evidencias.

## Diseño técnico

### 1. Composición y dependencia de 001

La ruta / del router de 001 sustituye HomePage por DashboardPage dentro de RequireSession/AppLayout.
AnalyticsProvider vive bajo la sesión autenticada y por encima de las páginas privadas para
mantener los resultados durante la sesión. No puede montar datos de otra generation/adminId/zona.
Un cambio de scope invalida y borra resultados antes de renderizar el nuevo administrador.

001 entrega cliente HTTP con Bearer, errores normalizados y cancelación/generación; snapshot
autenticado con adminId, generation, timezone, expiresAt y rol; protección de rutas; tokens y
componentes base. El contrato concreto está en [session-integration.md](./contracts/session-integration.md)
y 001 lo incorporó a su diseño (001 data-model §6, tareas 001 T010/T016/T019); 002 lo consume y
no reimplementa sesión ni cliente.
Los tokens no se exponen al estado de analíticas. Un error 401 obsoleto se descarta antes de
ejecutar el cierre global de sesión, igual que un éxito tardío.

Orden de dependencia: setup y sesión/cliente de 001 -> integración del provider y ruta de 002 ->
bloques operativos/estados bloqueados -> verificación real tras P1.
Adaptadores, reducer, formato y UI aislada se pueden diseñar y probar con mocks antes de completar
001, sin afirmar que esa prueba demuestra la integración real.

### 2. Bloques y filtros

| Bloque | Presentación | Filtro inicial | Entrega inicial |
|---|---|---|---|
| M1 usuarios registrados | MetricValue entero, unidad usuarios | Ninguno | Operativo |
| M2 usuarios activos | MetricValue entero, ayuda y período escrito | total; al elegir día/semana/mes se usa el actual | Operativo |
| M3 pantalla por edad | Indicador futuro y rango | Atajos 10–15/16–20 y campos 0–120 cuando se habilite | No disponible por P2 |
| M4 top5 apps | HorizontalBarChart + DataTable, unidad min | Ninguno; todo el historial | Operativo |
| M5 registros por mes de alta | MonthlyBarChart + DataTable | all cuando se habilite | No disponible por P7 y C-M5 |

Cada tarjeta recibe estado y acciones del provider; no ejecuta fetch propio. Filtros locales sin
filtro global. draftFilter se distingue de la selección válida: si es inválido, no se consulta,
se informa el motivo y el resultado anterior solo puede permanecer con su etiqueta anterior.
Actualizar omite bloques con borrador inválido y conserva el error de validación; no consulta
usando parámetros inválidos ni presenta datos de un filtro anterior como actuales.

M2 y M5 aplican automáticamente una selección completa válida; M3 futuro aplica atajos y usa
Consultar para campos propios (rango inicial técnico 10–15). Se compara la key canónica antes
de invalidar: elegir dos días de la misma semana ISO conserva la petición de esa semana, sin
abortar ni duplicar. Un borrador inválido sí invalida; al restaurar una selección válida se
inicia de nuevo si su petición fue cancelada, aunque coincida con la última selección aplicada.
Actualizar/Reintentar validan los controles actuales; para M3 futuro pueden aplicar el borrador
válido pendiente como Consultar. No usan el rango anterior como si correspondiera a campos nuevos.
Un rango personalizado válido que espera Consultar sale de carga a estado de formulario pendiente;
puede conservar un éxito anterior con su rango escrito, sin aparentar una consulta aún en vuelo.

### 3. Coordinación y memoria

[Data model](./data-model.md) fija discriminantes, transiciones y claves. El reducer almacena
estado y éxitos por key; los AbortController/Promise viven en el coordinador de consultas.
ensureLoaded es idempotente por key; iniciar la consulta registra inFlight de forma síncrona
antes del fetch. Una suscripción repetida comparte esa consulta, también en StrictMode.
La limpieza de una tarjeta solo desuscribe; cambiar filtro o terminar sesión sí invalida/aborta.

Las acciones Reintentar y Actualizar consultan deliberadamente aunque exista éxito en memoria,
compartiendo únicamente la misma solicitud vigente. Actualizar inicia cada bloque habilitado en
paralelo; su fin agregado puede usar Promise.allSettled, sin esperar a todos para mostrar los
que respondieron. Un cambio de selección canónica o borrador inválido aborta el request anterior,
aumenta requestId y exige
scope/key/requestId vigentes para aceptar éxito o error. Abortar es complementario a esas
comprobaciones, porque una respuesta puede haber llegado antes del aborto.

Ante network del mismo filtro, un éxito conservado —valor, null o serie vacía— sigue visible
como desactualizado con su timestamp original. Sin ese éxito se muestra solo error. 5xx,
422, 403 y respuesta inválida tienen tratamiento propio; no convierten datos en cero ni toman
un resultado de otro filtro. 401/expiración/logout/cambio de administrador borran todo, abortan
y descartan respuestas futuras. Recarga parte sin resultados aunque 001 restaure credenciales.

No hay polling, TTL frontend, refetch por foco, reintento automático ni persistencia. El último
éxito de cada key visitada vive hasta el fin de sesión; no se introduce una política de eviction
que haga desaparecer datos prometidos por Q3. Las solicitudes obsoletas no alimentan esa memoria.

### 4. Adaptación, fechas y números

Las respuestas entran como unknown y se validan en adapters.ts antes de almacenarse.
Conteos: enteros seguros no negativos. Promedios: números finitos no negativos, con null solo
en M3. No se coercionan strings numéricos ni campos ausentes. labels/values deben tener igual
longitud y tipos válidos; se validan aun si están vacíos. Se comprueba el eco de período/rango
donde el contrato lo devuelve. M4 conserva orden y categorías repetidas; M5 ordena por YYYY-MM
solo después de validar las etiquetas, sin completar meses. Detalles en
[analytics-api.md](./contracts/analytics-api.md).

Intl en español argentino formatea conteos, hasta un decimal para minutos y timestamps
DD/MM/AAAA HH:MM locales. No se redondea un conteo fraccionario para hacerlo válido.
Día/mes/semana usan componentes de calendario y validación real de fecha, año ISO y semana;
claves week son año ISO y número de semana con dos dígitos, sin W (por ejemplo 2026-40; el
2027-01-01 cae en 2026-53). IYYY-IW es el patrón SQL de la API, no el texto enviado. El año ISO puede diferir del año
calendario. La aritmética UTC de helpers no convierte la fecha del teléfono a la del admin.
No se usa texto libre ni new Date('YYYY-MM-DD') para reinterpretar días de actividad.

### 5. Presentación, accesibilidad y frescura

MetricBlock concentra título, filtro, estado, resultado, Reintentar y QueryTimestamp;
los componentes no dependen del nombre del endpoint. M1/M2/M3 son indicadores únicos.
HorizontalBarChart y MonthlyBarChart parten de cero, mantienen valor/unidad visibles y nunca
muestran porcentajes calculados. Cero máximo no produce división por cero. DataTable usa
caption y encabezados; nombres de apps completos y valores coinciden con las barras.

Se reutilizan crema, azul oscuro y celeste de tokens001. Tarjetas con min-width: 0, textos que
envuelven y grid que se apila; scroll horizontal únicamente en la región de meses cuando sea
necesario, con nombre y foco. Controles con etiquetas, errores asociados y foco visible.
Estados anunciados sin mover el foco innecesariamente ni depender del color. Contrato de UI en
[dashboard-ui.md](./contracts/dashboard-ui.md).

Cada bloque exitoso muestra Última consulta propia, incluido éxito vacío/null. Fallos y lecturas
de memoria conservan su hora. DataFreshnessNotice muestra «Los datos se sincronizan desde la app
cada 12 horas». Ni esa frecuencia ni el TTL del servidor representan la hora del último ETL;
no se muestra TTL en UI y Actualizar no dispara sincronización.

### 6. Disponibilidad y contratos externos

availability.ts es un registro explícito, cerrado por defecto para M3/M5.
Cada habilitación requiere revisión identificable de backend/contrato, evidencia reproducible
y cambio frontend deliberado revisado. No se inventa una versión futura ni se usa el schema o
info.version del OpenAPI para adivinar correcciones.

| Dependencia | Responsable | Criterio de cierre | Efecto |
|---|---|---|---|
| 001 | Área C — FrontAdmin | Cliente/sesión/guards/layout implementados y contrato de integración satisfecho | Requisito para integrar y probar realmente 002 |
| P1 CORS target FastApi | Área C — APIAdmin; validación D/QA | Orígenes/headers/métodos configurados; preflight y GET protegido desde navegador real | Pendiente; condiciona integración entre orígenes |
| P2 fórmula de M3 | Área C — APIAdmin; verificación D/QA | Sumas usuario-día, promedio por usuario y promedio entre usuarios; dataset real devuelve 75; ausentes/null/0/edades; contrato y caché verificados | M3 bloqueada hasta cierre |
| P7 aislamiento de zona M5 | Área C — APIAdmin; verificación D/QA | Dos zonas, mismo period, caché caliente, ambos órdenes; límites/buckets explícitos y revisión registrada | M5 bloqueada hasta cierre |
| C-M5 semántica temporal | Negocio/Área C con APIAdmin y D/QA | Confirmar si la regla actual (acotados con corte inclusivo en hoy 00:00 local; all incluye hoy; meses en UTC) es la deseada; cualquier cambio lo hace APIAdmin | Confirmación necesaria antes de habilitar M5 |
| Q6 evento de actividad | Área A — Android; coordinación C/D | Definición escrita del evento que crea activity/{fecha} | No bloquea M2 con texto provisional |
| P9 tipado OpenAPI | Área C — APIAdmin | Schema útil M2 y errores coherentes | No bloquea; adaptadores explícitos |
| Origen de producción | Área C — APIAdmin/despliegue | Configuración y prueba desde origen definitivo | Pendiente de despliegue, sin bloquear diseño |

P2/P7 y C-M5 tienen criterios en analytics-api.md; mocks no certifican su cierre.
Todo cambio necesario de backend/ETL se registra como dependencia; este comando no lo aplica.

## Plan de verificación

| Área | Evidencia prevista | Spec 002 |
|---|---|---|
| M1 con datos/cero/inválidos; roles y protección | Adaptador unitario, MSW, GET real y login Admin/SUPERADMIN | US1; FR-001–005, 011–012; SC-001/005 |
| M2 total/day/week/month, validación y año ISO | Helpers/adaptadores, request MSW y datos de actividad conocidos en API real | US2; FR-006–020; SC-003/004/006 |
| M4 0/2/5 apps, repetidas, valores y orden | Adaptador/tabla, MSW y comparación real con fixture QA | US4; FR-028–031, 044–046; SC-001/005/007 |
| M3/M5 no disponibles y sin llamadas | Integración MSW/teclado y revisión Network | US3.1–2/US5.1–3; FR-023–025/036; SC-011/014 |
| Carga/falla/retry/actualizar independientes | MSW con delays/errores por bloque; contadores de requests | US6; FR-003/037–039; SC-002 |
| 20 cambios, doble envío, StrictMode y respuestas tardías | MSW/promesas controladas; scope/key/requestId, incluido 401 antiguo tras otro login | US2.6/US6.7/9; FR-008/042; SC-003/009 |
| Borradores diferentes de la misma semana y restauración válida | Dos días de una misma semana conservan una solicitud; inválido -> misma key válida sustituye la cancelada sin carga permanente | US2.5/6; FR-007–009; SC-003/004 |
| M3 futuro con borrador completo pendiente | Cancelación del rango anterior sale de carga; espera Consultar o acción explícita que aplique el rango vigente | US5.10–13; FR-007–009/026/039 |
| Red, resultado mismo filtro, timestamp, limpieza total | MSW network, timers controlados, recarga/logout/storage audit | US6.4/8/10; FR-040–041; SC-009/010 |
| Gráficos, tablas, teclado y 320/768/1280 | RTL/axe para semántica; navegador/lector de pantalla para layout y operación | US7; FR-043–049; SC-007/008/014 |
| M3 futuro con fórmula y ausentes | SQL/API reales + caché, dataset spec con resultado 75 | US5.4–13; FR-021–027; SC-012 |
| M5 futuro con zonas y límites | API real/Redis caliente en ambos órdenes tras P7/C-M5 | US3.3–9; FR-032–036; SC-013 |

La guía [quickstart.md](./quickstart.md) separa comandos futuros, fixtures, escenarios simulados,
integración real y revisión visual. Build/tipos/lint/tests se ejecutan tras implementación de 001/002;
no hay resultado funcional de esos checks en esta fase de planificación.

## Project Structure

### Documentation (feature)

    specs/002-analiticas-actividad/
    ├── spec.md
    ├── checklists/requirements.md
    ├── plan.md
    ├── research.md
    ├── data-model.md
    ├── quickstart.md
    └── contracts/
        ├── analytics-api.md
        ├── session-integration.md
        └── dashboard-ui.md

tasks.md corresponde al siguiente comando y no se genera aquí.

### Source Code (estructura prevista; no creada en este paso)

    FrontAdmin/
    ├── package.json, tsconfig.json, vite.config.ts, index.html   (base 001)
    ├── src/
    │   ├── app/router.tsx, api/client.ts, api/errors.ts         (reutilizados 001)
    │   ├── session/SessionProvider.tsx, routes/, styles/         (reutilizados 001)
    │   ├── pages/DashboardPage.tsx
    │   ├── analytics/
    │   │   ├── types.ts, adapters.ts, filters.ts, formatters.ts
    │   │   ├── query-keys.ts, queries.ts, reducer.ts
    │   │   ├── AnalyticsProvider.tsx
    │   │   └── availability.ts
    │   └── components/analytics/
    │       ├── MetricBlock.tsx, MetricValue.tsx, BlockState.tsx
    │       ├── QueryTimestamp.tsx, DataFreshnessNotice.tsx
    │       ├── ActivePeriodFilter.tsx, AgeRangeFilter.tsx, RegistrationPeriodFilter.tsx
    │       ├── HorizontalBarChart.tsx, MonthlyBarChart.tsx, DataTable.tsx
    │       └── estilos CSS Modules junto a componentes
    └── tests/
        ├── msw/analytics-handlers.ts
        ├── unit/analytics-adapters.test.ts, analytics-filters.test.ts
        ├── unit/analytics-state.test.ts, analytics-formatters.test.ts
        └── integration/
            ├── dashboard.test.tsx, analytics-queries.test.tsx
            └── analytics-session.test.tsx, analytics-a11y.test.tsx

**Structure Decision**: una SPA en FrontAdmin. HTTP y sesión de 001; módulos de analíticas
acotados al estado/adaptación de estas cinco métricas. Componentes reutilizables solo donde
existe uso real. No preparar bibliotecas para tareas/competencias/demografía futuras.

## Constitution Check — después del diseño

Revisado contra research.md, data-model.md, los tres contratos y quickstart.md.

| Principio | Resultado del diseño final |
|---|---|
| I–IV | Una SPA, un cliente y una sesión de 001; acceso protegido para ambos roles; sin tocar otras capas |
| V | Cinco contratos explícitos y validación de unknown; fórmulas del servidor sin recálculo; M3/M5 deshabilitadas y C-M5 sin decisión inventada |
| VI | Éxitos por key/scope solo en memoria, incluidas respuestas null/vacías; borrado al terminar sesión; timestamp separado de frecuencia y TTL |
| VII | Indicadores y barras con tabla visible, controles accesibles y revisión de layout desde 320 px prevista |
| VIII | Diseño y trazabilidad FR/US/SC completos para la entrega parcial; pruebas reales distinguidas de mocks y todavía pendientes de implementación |

**Resultado**: cumple para el alcance parcial autorizado. Se mantiene la excepción documental
registrada antes del diseño; no se declaran ratificación ni contratos externos cerrados.
001/P1 bloquean la integración real; P2 bloquea M3; P7/C-M5 bloquean M5. No hay incertidumbres
técnicas sin resolver que impidan generar tasks de M1/M2/M4 y los estados no disponibles.

**Verificación documental de este comando**: siete artefactos de diseño, un título principal
por archivo, sin placeholders ni comentarios de plantilla; fences Markdown balanceados y
enlaces locales existentes. El contexto activo persistido apunta a esta feature.
No hay extensions.yml para hooks before_plan/after_plan. No se generó tasks.md ni código.
Tampoco se instalaron dependencias ni se ejecutaron checks funcionales de la aplicación.

## Complexity Tracking

| Condición/excepción | Por qué se necesita | Alternativa descartada |
|---|---|---|
| Plan parcial pese al TODO de cerrar contratos antes de /plan | Autorización expresa del usuario y estados bloqueados ya definidos en spec; deja avanzar M1/M2/M4 | Esperar P2/P7 sin diseñar partes independientes desaprovecha la separación acordada |
| P1 y 001 pendientes de integración | Se describen interfaces y validación futura sin certificar una aplicación funcionando | Declarar CORS y setup listos sin evidencia del target |
| C-M5 sin decisión final | Cambia qué registros entran; M5 queda bloqueada y debe aclararse antes de habilitar | Inventar exclusión de hoy para all o filtrar en FrontAdmin |

No hay violaciones técnicas adicionales ni frameworks nuevos. Las dependencias no se confunden
con resultados de verificación. La siguiente fase puede preparar tasks para lo operativo y
los estados bloqueados; las habilitaciones futuras deben conservar sus condiciones de cierre.
