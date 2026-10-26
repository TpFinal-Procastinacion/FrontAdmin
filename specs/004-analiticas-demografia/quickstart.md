# Quickstart: 004-analiticas-demografia

Guía de verificación. 001/002/003 están implementados en `FrontAdmin/`; esta feature añade el módulo propio
`src/analytics/demographics/` + `src/components/analytics/demographics/`, reutilizando los componentes de 002 y la composición existente de 003.

## Estado de implementación (2026-10-25, /speckit.implement)

**57 tareas verificadas de 79** para la entrega disponible. Las 18 tareas CONDICIONADAS
(T045–T055, T066–T072) siguen bloqueadas por P10/P5. T031, T041 y T065 tienen pruebas reales creadas,
pero permanecen pendientes de ejecución contra el entorno real. T076 conserva la revisión manual pendiente.
Las casillas de `tasks.md` indican trabajo verificado, con las equivalencias de rutas descritas aquí.

- DD1 y DD2 operativos con un único “Actualizar” junto a 002/003. DD3 y DD4 sin selector, cifras, hora ni
  reintento, y sin tráfico a país o dispositivos, incluso con handlers simulados que ofrecen modelos.
- Corregido el coordinador: memoria del último éxito por scope/recurso, promesa compartida en curso,
  `ensureLoaded` idempotente y actualización/reintento deliberados. Red/5xx conserva valor **o vacío** y hora
  originales; respuesta inválida/4xx oculta los datos. La sesión abortada cancela y vacía inmediatamente.
- Tipos, claves codificadas, filtro abierto, slots y protección de respuestas tardías implementados. Las pruebas
  inyectan recursos sintéticos para DD3: 20 cambios desordenados, retorno a una clave exitosa y `finally` viejo.
  Esto verifica infraestructura, no la UI futura de país ni P10. Producción no registra endpoints/adapters de país o marca.
- Género usa las barras y la tabla compartidas ampliadas con porcentaje y posiciones estables. Orden fijo
  Hombre/Mujer/No binario, categorías desconocidas preservadas, singular con 1, denominador y aviso de 12 horas visibles.
- Textos centralizados, pruebas de integridad, estados, sesión y accesibilidad dedicadas. Tabla con caption,
  encabezados y porcentaje; barras decorativas; regiones y reintentos en el orden visual.
- 001, 002 y 003 **tienen código y pruebas**, y sus regresiones pasan. Esto no cierra los gates externos propios
  de 003 (sus métricas bloqueadas conservan su estado); el texto de 2026-10-14 sobre “solo diseño” era histórico.

**Arquitectura final / equivalencias de tareas**: se conserva el módulo propio ya existente de 004.
`types.ts`, `resources.ts`, `store.ts`, `filters.ts`, `adapters/common.ts`, `formatters.ts` y `percent.ts` de
`src/analytics/demographics/` implementan las capacidades de T005–T019/T060; no se añade otro reducer ni se
reescriben los proveedores de 002/003. `store.ts` gobierna memoria y slots; `useDemographics.ts` lo liga a la sesión.
`DashboardPage.tsx` ya compone los tres stores. SD-4 sí se aplica a `HorizontalBarChart.tsx`/`DataTable.tsx` compartidos.
El indicador de edad conserva su presentación propia para un decimal; `QueryTimestamp` y `DataFreshnessNotice`
se reutilizan. Estilos comunes en `DemoBlock.module.css` y `DemographicsSection.module.css` cubren DD2–DD4.
`tests/setup.integration.ts` sustituye la ruta de setup propuesta; la suite incluye `tests/a11y/`.
El selector y el orden/adapters específicos de país y marca siguen en las tareas condicionadas.

**Verificación (2026-10-25)**: Node 24.11.1/npm 11.6.2 en Windows. `npm.cmd ci`, typecheck, lint y build ejecutados.
La suite completa final pasó: **404 pruebas correctas y 7 omitidas** (51 archivos correctos y 3 de integración real omitidos; 54 en total). No se incorporaron frameworks ni dependencias de runtime.
PowerShell bloquea `npm.ps1`: en este equipo se usa `npm.cmd`. Vitest/Vite necesitaron ejecución fuera del sandbox
porque esbuild no podía leer directorios superiores; la instalación inicial falló por EACCES de red.

**Límites de la evidencia**: no hay API real, credencial ni base de referencia configuradas. Las pruebas reales
se omiten explícitamente; no se declara P1 cerrado. Los intentos de navegador local agotaron el tiempo al navegar
antes de cargar la sección: no se certifican 320/768/1280 px ni lector de pantalla. Axe/RTL sí pasaron; jsdom no mide layout.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-25) |
|---|---|---|
| 001 implementado (sesión, `requestProtected`, rutas) y G-TEST resuelto | todo | hecho |
| 002 implementado con los cambios compartidos SD-1 a SD-8 | dashboard, coordinador, tabla y barras | capacidades verificadas; módulo propio y componentes compartidos, ver equivalencias |
| 003 (disponibilidad por métrica, recursos, registro de secciones) | gates y composición | hecho |
| APIAdmin (FastApi) con PostgreSQL y Redis y el conjunto de referencia cargado | pruebas reales | no disponible en este sandbox |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi (P1) | navegador real | pendiente de preflight y navegador real; configuración efectiva no verificada |
| Un administrador activo `Admin` y otro `SUPERADMIN` | roles | no disponible en este sandbox |

**Conjunto de referencia (simulado o cargado en la base de prueba)**: 10 usuarios sincronizados; edades 18, 20, 22, 26, 28, 30 (cuatro sin edad) → promedio 24,0; género Hombre 4,
Mujer 3, No binario 1, sin dato 2; país Argentina 5, Chile 2, sin dato 3.

## Escenarios

### A. Con API simulada (MSW; sin backend)

1. **Edad** (spec US1): `24.0`; `"24.0000000000000000"`; `null` → "Sin datos…"; `-3`, `150`, `"abc"`, `NaN`, `true`, objeto y clave ausente → error, nunca 0 ni "Sin datos".
2. **Género** (US2): referencia con rótulos y orden; etiqueta desconocida tal como llega; categoría ausente sin fila en cero; `labels: []`; porcentajes que suman 99,99 (válido);
   `labels`/`values` de distinta longitud, conteo `-1`/`1.5`/`"2"`, porcentaje `101`/`"20"`/ausente, y porcentajes incoherentes (±0,01) → error sin barras parciales.
3. **Porcentaje redondeado** (spec FR-037): género con cantidad 1 y `0` → "Menos de 0,01 %"; cantidad 0 → "0 %"; país (`unconfirmed`) con cantidad 1 y `0` → "0 %"; sin inventar umbral.
4. **Bloqueo** (US3.1–4, US5): con DD3 y DD4 `disabled`, **cero** solicitudes a `/country` y `/devices` al montar, con "Actualizar" y con intento de "Reintentar"; mensajes exactos; sin selector,
   "0", "Sin datos", "Reintentar" ni "Última consulta"; edad y género funcionan; `/devices` con modelos no se agrupa ni se muestra como marca.
5. **País (solo con registro inyectado en el test; no certifica P10)**: distribución con "No informado" al final y fuera del selector (nota visible); Chile → `[2]`/`[20]` → "20 % del total"; `?country=Peru` →
   `labels: []` → "Sin usuarios en Peru" y "0 usuarios — 0 %"; fila ajena, más de una fila, `percentages` ausente o fuera de [0, 100] → error; "Argentina"/"argentina" como filas separadas; etiqueta vacía → "Sin nombre".
6. **20 cambios rápidos de país** con respuestas desordenadas: gana el último (SC-006); las respuestas de otras keys no alimentan la memoria; volver a una key con éxito la muestra sin reconsultar.
7. **Aislamiento**: un bloque falla (5xx) y los demás de las tres secciones siguen; "Reintentar" repite solo ese bloque; en país, global y tarjeta se reintentan por separado (SC-007).
8. **Resultados conservados**: red/5xx con éxito previo de la misma key → aviso y hora original; inválida o 4xx → solo error; país sin éxito previo → solo error.
9. **Sesión**: logout, expiración, 401 vigente y cambio de administrador durante una consulta → nada visible ni restaurado, país seleccionado vacío; 401 de generación vieja no cierra una sesión nueva; sin escrituras en `localStorage`/`sessionStorage`/IndexedDB (SC-008).
10. **Textos**: búsqueda automatizada de términos internos (APIAdmin, ETL, endpoint, Redis, Firestore, caché, TTL, `avg_age`, `labels`, `percentages`) y de acciones de edición (SC-011).

### B. Contra APIAdmin real (marcadas como integración; no corren sin entorno)

1. Desde `http://localhost:5173`, abrir el dashboard: las llamadas a `/age/average` y `/gender` resuelven sin error de CORS (P1). Verificar que el cliente envía `country` codificado sin alterarlo (p. ej., "São Tomé", "Côte d'Ivoire", espacios).
2. **Edad**: primera llamada (número) y segunda (texto desde caché) muestran el mismo valor; base sin edades → `null`.
3. **Género**: comparar con la base (Hombre 4, Mujer 3, No binario 1, sin dato 2; 40/30/10/20 %).
4. **Contrato**: `/devices` no contiene campo de marca (guardia de contrato; no habilita DD4).
5. **Población**: registrar si existen usuarios descartados por edad inválida en el origen (P11), sin afirmar que la población sea completa.

### C. Evidencia de habilitación (cuando se cierre cada gate)

- **DD3 (P10)**: ejecutar la **matriz de colisión** de `contracts/analytics-api.md` (Argentina/argentina, Global/global, `?country=` vacío, global↔filtrada intercaladas, dos clientes) con caché fría y caliente;
  verificar Chile = 20 % del total global y país sin usuarios. Adjuntar salida y revisión de contrato §13. Solo entonces cambiar `availability`.
- **DD4 (P5)**: contrato publicado (campo de marca, endpoint, respuesta, conteo por usuario, ausente) y prueba real con datos cargados desde el origen; luego registrar el recurso y el adapter y cambiar `availability`.
- **DD1/DD2**: evidencia de `contracts/analytics-api.md` §"Condiciones de habilitación" antes de fijar su `reviewRef`.

### D. Manual de accesibilidad y diseño

Teclado completo, foco visible, lector de pantalla en las tablas, 320 / 768 / 1280 px sin desplazamiento horizontal de página (la tabla de países desplaza solo su contenedor), textos sin nombres internos.

## Qué no es evidencia

Una prueba con mocks para un gate; un valor numérico presente; una respuesta de forma válida; la validación de etiqueta o de coherencia de `/country`; un `/devices` con modelos; `0`; o cambios locales de P1/P10/P11 sin ejecución y sin revisión.


## Registro de verificación y pendientes (2026-10-25)

| Escenario | Resultado | Evidencia |
|---|---|---|
| A1 edad | PASS simulado | demo-adapter-age, demo-age-block: número, string, null, cero, ausente e inválidos |
| A2 género | PASS simulado | demo-adapter-distribution, demo-labels-gender, demo-gender-block: referencia, repetidas, desconocidas, ausentes, 99,99/100,01, errores |
| A3 porcentajes | PASS unit/UI disponible | demo-percent: twoDecimals/roundingCause/unconfirmed; género con 1 y porcentaje 0 |
| A4 bloqueos | PASS simulado | demo-unavailable-country/brand, demo-availability/resources/store; handlers de modelos no consumidos |
| A5 país habilitado | NO EJECUTADO / G-P10 | No se implementó UI ni adapter condicionado; no hay evidencia de P10 |
| A6 concurrencia | PASS de infraestructura simulada | demo-slots: 20 cambios, abortos, memoria por key, descarte de éxito/error/finally; no certifica país real |
| A7 aislamiento | PASS en alcance disponible | demo-states + regresiones del dashboard; retry local, actualización en paralelo y sin barrera |
| A8 conservación | PASS simulado | demo-store/demo-states: red/5xx retiene valor o vacío y hora; inválida/4xx sin dato; nunca otro país |
| A9 sesión | PASS simulado | demo-session + demo-slots: 401 concurrentes y tardío, expiración, logout, scope, recarga, sin storage de analíticas |
| A10 textos/integridad | PASS estático/UI | demo-copy, demo-integrity y axe; mensajes sin detalle interno, sin inferencias ni cruces de respuestas |
| B1–B5 API real | OMITIDOS / PENDIENTES | T031/T041/T065 creadas; no hay entorno/credencial/fixture real configurados |
| C DD3/DD4 | BLOQUEADOS | T045–T055/T066–T072, P10/P5 abiertos; lectura local no equivale a ejecución real |
| D semántica y teclado | PASS RTL/axe | demographics-section.a11y: encabezados/caption, denominador, barras decorativas, orden de retry y Enter |
| D layout/lector | PENDIENTE T076 | Navegador local agotó tiempo antes de navegar; no se certifica layout ni lectura manual |

### Cómo ejecutar la verificación real preparada

`npm.cmd run test:real` selecciona el proyecto `integration-real`; sin activación las pruebas se omiten.
Configurar en la terminal `RUN_REAL_DEMOGRAPHICS=1`, `REAL_API_BASE_URL` y `REAL_API_TOKEN` (cuenta de prueba,
sin versionar ni imprimir el token). `REAL_PANEL_ORIGIN` por defecto es `http://localhost:5173`.

- `REAL_DEMO_REFERENCE=1`: exige el conjunto de 10 usuarios de esta guía; no crea ni modifica la base.
- `REAL_DEMO_EMPTY=1`: ejecutar en una **corrida separada**, contra la base vacía/sin edades preparada externamente.
- `REAL_DEMO_COLD_CACHE=1`: habilita la comprobación estricta número en cache miss/texto en cache hit; requiere
  preparar externamente una caché fría con edades no nulas **antes** de la suite. El frontend no la limpia.
- Un preflight por HTTP no reemplaza una consulta autenticada desde el navegador. P1 no se cierra por ese caso aislado.
- El guardia de dispositivos es informativo; una evolución de contrato requiere revisión, nunca habilita DD4.
- Ninguna prueba con mocks o de infraestructura satisface la matriz real de P10 ni el contrato de P5.

### Propuestas aisladas (no se registra aprobación de negocio)

| Decisión | Estado y punto de cambio |
|---|---|
| DP-1 | Propuesta conservada: rango 0–120 aislado en adapters/age-average.ts |
| DP-2 | Propuesta conservada: filtros/opciones de filas; selector pendiente G-P10 |
| DP-3 | Propuesta conservada: texto de país vacío reservado; UI pendiente G-P10 |
| DP-4 | Propuesta conservada: coherencia ±0,01 en adapters/common.ts como defensa; validación específica de país pendiente |
| DP-5 | Propuesta conservada: sortGender fijo; orden de países pendiente G-P10 |
| DP-6 | Propuesta conservada: “Sin nombre” centralizado; uso en país pendiente G-P10 |
| DP-7 | Propuesta conservada: bloqueo completo DD3, sin exposición global ni filtrada; no se relajó |

### Trazabilidad de cierre (plan.md)

| Requisitos | Evidencia / estado |
|---|---|
| FR-001–FR-005 | Dashboard/roles y cuatro bloques; lectura, sin acciones de edición; población sincronizada |
| FR-006–FR-012, SC-001/SC-002 | Edad, distribución y rótulos, pruebas unitarias/MSW |
| FR-011, FR-013–FR-018, SC-003 | País habilitado condicionado; tipos, filtros y slots verificados sin endpoint ni UI productivos |
| FR-019a/b, FR-020–FR-023, SC-004 | Disponibilidad + cero consultas; no marca inferida |
| FR-024–FR-027, SC-005 | Validación estricta completa y filas repetidas por posición |
| FR-028–FR-033, SC-007/SC-008 | Coordinador/estados/sesión, conservación y cancelación por scope |
| FR-018/FR-031, SC-006 | Carrera de 20 selecciones simuladas; resultado final y memoria correctos |
| FR-034–FR-038, SC-010 | Barras por cantidad, tabla equivalente, formatos, axe/teclado; layout/lector pendientes |
| FR-039, SC-011 | copy.ts y auditoría de integridad; errores normalizados en español |
| SC-009 | Adapter y formato de una única respuesta, sin cruces ni cambio de denominador |

### Comprobaciones finales

| Comprobación | Resultado 2026-10-25 |
|---|---|
| Checklist requirements.md (solo lectura) | PASS: 27/27, sin pendientes |
| npm.cmd run typecheck | PASS |
| npm.cmd run lint | PASS |
| npm.cmd run build | PASS: 147 módulos compilados |
| npm.cmd test | PASS: 404 correctas; 7 reales omitidas; 51 archivos correctos y 3 omitidos |
| Regresiones 001/002/003 | PASS dentro de la suite completa; disponibilidad y filtros previos conservados |
| git diff --check | PASS |
| Hooks before/after implement | No existe .specify/extensions.yml; ninguno registrado |
| Tareas de 004 | 57 verificadas; 18 condicionadas y 4 pendientes de evidencia real/manual |

## Actualización 26/10/2026: promedios de tareas y país

TC1/TC2 y DD3 habilitados tras cerrar P3 (solo tareas) y P10 con API/PostgreSQL/Redis reales. Ver [evidencia y comandos](../../docs/verificacion-tareas-pais.md). Para conectar el proyecto original en Linux: [guía](../../docs/puesta-en-marcha-linux.md). No se certifica la extracción original de Firebase; falta acceso autorizado.
