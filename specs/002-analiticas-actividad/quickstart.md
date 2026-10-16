# Quickstart: validar 002-analiticas-actividad

**Fecha**: 2026-10-13. **Área**: C — Notificaciones + Admin.
**Estado**: implementación por fases iniciada el 2026-10-16. El procedimiento original de
planificación se conserva abajo; los resultados efectivos se registran en la sección 8.

## 1. Requisitos previos

1. Implementar la base de 001: entrada React + TypeScript, scripts de build/tipos/lint/pruebas,
   sesión y perfil, cliente HTTP, configuración por entorno, layout privado y tokens CSS. Validar
   primero sus flujos de login, restauración, expiración y logout.
2. Usar **`APIAdmin/FastApi`** como target de integración de esta spec. `APIAdmin/Api` es otra copia;
   su CORS o autenticación no demuestran el contrato del target elegido.
3. Contar con PostgreSQL/Redis y la API configurados por sus responsables en un entorno de QA.
   No utilizar datos de producción para preparar casos ni ejecutar SQL, migraciones o ETL desde
   el frontend o como paso de este quickstart.
4. Tener cuentas propias activas de QA, una `Admin` y una `SUPERADMIN`, con perfil disponible
   en `/admins/me`. La zona IANA del login debe ser aceptada por la API. No usar el administrador
   de fallback del entorno como sustituto de un perfil real.
5. Resolver y verificar **P1/CORS en FastApi** para el origen de la SPA. P1 sigue pendiente en el
   target observado; este documento no afirma que el preflight esté aprobado.
6. Mantener M3/P2 y M5/P7 **bloqueadas**. Su activación exige corrección real, versión documental
   registrada y evidencias condicionadas de la sección 6. M5 además requiere aclarar C-M5.

El código JavaScript y el Chart.js CDN del prototipo no sustituyen estos requisitos previos.

## 2. Ejecución prevista

Desde la raíz del repositorio, con un entorno Python ya creado y dependencias de FastApi instaladas,
el arranque en PowerShell/Windows sería:

```powershell
Set-Location APIAdmin/FastApi/service
& .\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

En un entorno POSIX cuyo virtualenv corresponda a esa plataforma:

```sh
cd APIAdmin/FastApi/service
.venv/bin/python -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

El virtualenv presente en el árbol puede pertenecer a otra plataforma; no se supone que su binario
pueda ejecutarse en Windows. Crear/instalar un entorno Python corresponde al setup de APIAdmin,
no a una acción realizada durante este plan.

En otra terminal, desde `FrontAdmin/`, tras entregar 001:

```powershell
if (-not (Test-Path -LiteralPath .env)) {
    Copy-Item -LiteralPath .env.example -Destination .env
}
npm install
npm run dev
```

La copia inicial de `.env.example` se hace solo si `.env` aún no existe. Configurar el valor
`VITE_API_BASE_URL=http://localhost:8000` conforme al contrato de configuración de 001, sin guardar
tokens o contraseñas en variables de build. La URL exacta del servidor de desarrollo se toma de
001; su origen previsto es `http://localhost:5173`.

Los siguientes scripts son los previstos por 001 y se podrán usar cuando existan `package.json`,
dependencias y código implementado. No se reportan como ejecutados o aprobados:

```powershell
npm run build
npm run typecheck
npm run lint
npm test -- --run
```

`npm test -- --run` usa Vitest en una pasada, si el script `test` de 001 es Vitest. La versión
efectiva de cada dependencia y sus scripts se verifican contra el package.json/lockfile entregado
por 001; 002 no instala otro framework ni una biblioteca de gráficos.

### Comprobación de P1

Con la SPA y FastApi del entorno de QA identificados, comprobar un preflight de una ruta protegida
desde el origen exacto de la SPA. Debe admitir ese origen, `GET` y los encabezados usados
(`Authorization` y, para M5 futuro, `X-Client-Timezone`). Comprobar además la consulta real desde
el navegador y su respuesta. Una petición exitosa fuera del navegador no demuestra CORS.
Registrar el origen, el target y la evidencia; no atribuir a FastApi un middleware verificado
en la copia `APIAdmin/Api`. Hasta entonces, la integración entre orígenes sigue pendiente por P1.

## 3. Datos de QA y evidencia

El responsable de QA/API prepara una fixture dedicada y documenta sus resultados esperados,
fechas/zonas y versión. Sus cuentas, respuestas y valores no se incorporan a la interfaz ni se
usan para rellenar silenciosamente una API sin datos.

Los ejemplos conocidos del contrato incluyen M1 `total_users=5`, M2 `active_users=1` para una
selección conocida, y M4 `labels=["Instagram"]`, `values=[45.0]`. Solo sirven como referencia
de forma y como posibles expectativas de una fixture que QA haya confirmado. No garantizan
valores del servicio actual ni son expectativas universales de producción.

Preparar los siguientes grupos de casos:

| Grupo | Uso |
|---|---|
| Población con datos y períodos conocidos | Comparar M1/M2/M4 con la respuesta real y las expectativas documentadas de QA |
| Base de QA sin usuarios | M1/M2 muestran 0, M4 vacío; M3/M5 siguen no disponibles |
| Datos de apps con 2/5 categorías, nombres largos y etiquetas repetidas | Comprobar orden, lectura y ausencia de agrupación por nombre |
| Respuestas inválidas y errores | Preferir handlers MSW para no alterar datos reales de APIAdmin |
| Fixture P2 del ejemplo de la spec | Solo después de la corrección, verificar 75 min por usuario por día |
| Fixture P7 con registros próximos a cortes locales | Solo después del cierre de P7/C-M5, comprobar aislamiento entre zonas y límites acordados |

En cada ejecución real registrar versión de frontend/contrato/API, target, origen, zona del login,
fixture, filtros, respuestas observadas y resultado de los casos. Nunca registrar token o contraseña.
Clasificar la evidencia como **simulada**, **integración real** o **manual en navegador** y señalar
los casos condicionados que aún no se puedan ejecutar.

## 4. Pruebas automatizadas previstas

Reutilizar Vitest, React Testing Library, user-event, MSW y vitest-axe de 001. Las pruebas consultan
el DOM por roles, nombres y contenido observable; no prueban el dibujo interno de CSS ni replican
la implementación del coordinador. Casos recomendados:

Rutas previstas del plan: `tests/msw/analytics-handlers.ts`, pruebas unitarias
`tests/unit/analytics-{adapters,filters,state,formatters}.test.ts` y pruebas de integración
`tests/integration/{dashboard,analytics-queries,analytics-session,analytics-a11y}.test.tsx`.
Se integran con `src/analytics/` y `src/components/analytics/`; esos módulos y pruebas todavía
no se escribieron en este paso documental.

| Caso | Resultado esperado | Referencias |
|---|---|---|
| Adaptar M1/M2/M4 válidos y vacíos | Valores conservados; 0 válido; serie vacía diferenciada | US1/US2/US4; FR-011–020, FR-028–031; SC-001/005 |
| Tipos/formas inválidos | Error para conteos fraccionarios, negativos, no finitos, campos ausentes, tipos inesperados o arrays desalineados; no coerción a 0 | FR-038; SC-005 |
| Promedios decimales, `null` admitido y cero | Promedio finito con hasta un decimal; `null` de M3 es sin datos y 0 es dato | US5.12; FR-026/038/046; SC-005/006 |
| Filtros de actividad | Total sin clave; claves día/mes/ISO válidas; cambios completos válidos se aplican automáticamente y borradores incompletos/futuros no consultan | US2.2/5; FR-013–019; SC-004 |
| Bordes de calendario | 2027-01-01 genera 2026-53; cambio de año, febrero bisiesto y semana inválida | Edge Cases; research R7 |
| M3/M5 bloqueadas | Mensaje accesible, controles inoperables, ausencia de valores y cero llamadas a esos endpoints | US3.1/US5.1–3; FR-023/036; SC-011 |
| Carga y fallo independientes | Un bloque lento/fallido no demora los otros; reintento solo del afectado | US6.1/2; FR-003/039; SC-002 |
| Actualizar | Vuelve a consultar habilitados con filtros actuales; no consulta bloqueados ni promete sincronización nueva | US6.3; FR-039/041 |
| Actualizar con borrador inválido | Omite ese bloque y conserva la validación; no consulta usando el filtro anterior como si fuera el nuevo | US2.5; FR-007–009; plan §2 |
| Misma key en vuelo | Montaje/suscripción repetida, StrictMode y acciones repetidas comparten la consulta; tras acabar, Actualizar sí inicia otra | research R4; FR-003/039 |
| 20 cambios rápidos con respuestas desordenadas | Solo la selección vigente modifica el bloque; respuestas/errores anteriores no sobrescriben el resultado | US2.6/US6.9; FR-008; SC-003 |
| Borrador inválido durante consulta | Invalida respuesta en vuelo; no consulta ni cambia el rótulo del resultado previo a uno inválido | US2.5; FR-007–009 |
| Dos fechas de la misma semana ISO | Conserva la consulta/resultado de la misma key; no aborta sin reemplazo ni agrega una consulta duplicada | FR-008/014; SC-003/004 |
| Inválido y vuelta a la misma key válida | Sustituye la consulta cancelada, aunque la selección aplicada coincida; no queda cargando sin request | US2.5/6; FR-007–009 |
| M3 futuro con rango válido pendiente | Consultar, Actualizar o Reintentar aplica el borrador validado; no consulta el rango anterior como si fuera el nuevo | FR-007–009/026/039 |
| M3 futuro: edición durante consulta | Un borrador válido aún no aplicado sale de carga a «Rango pendiente de consulta»; solo conserva un éxito anterior identificado, sin petición fantasma | US5.10–13; FR-007–009/026 |
| Fallo de red tras éxito de la misma key | Resultado conservado, aviso y timestamp original; resultado correcto vacío/null conserva su significado | US6.4; FR-040/041 |
| Filtro nuevo falla | No muestra datos del filtro anterior como fallback del nuevo | US6.9; FR-040 |
| Timestamp | Solo éxito validado vigente lo cambia; fallo, aborto, respuesta obsoleta o memoria no lo cambian | US6.8; FR-041 |
| 403 | Error del bloque sin logout | US6.6; FR-042 |
| 422 como texto o lista | Mensaje de validación en español; no se trata como 0, vacío ni expiración | Edge Cases; FR-038/049 |
| 401/expiración/logout/cambio de administrador | Limpieza inmediata; ninguna respuesta tardía restaura datos | US6.5/7/10; FR-040/042; SC-009 |
| 401 tardío de otra sesión | Cliente valida generación antes de manejarlo; no cierra una sesión nueva | research R5; FR-004/042; SC-009 |
| Tabla y mensajes | Valores/unidad/período equivalentes; no porcentajes, JSON de depuración ni nombres de sistemas internos | US7.3; FR-045/049; SC-007/014 |

Los delays y respuestas fuera de orden se controlan con MSW para repetir las carreras, incluyendo
casos en los que abortar llega tarde. La generación de sesión y el requestId/filtro siguen siendo
necesarios aunque el transporte ignore o no complete a tiempo el aborto.

## 5. Integración real y revisión manual

Ejecutar estas verificaciones solo una vez implementadas 001/002 y disponible FastApi con P1.

| Caso | Procedimiento y esperado | Referencias |
|---|---|---|
| Ambos roles | Iniciar sesión como Admin y SUPERADMIN; ambos acceden a `/` y sus métricas habilitadas | FR-001/002; SC-001 |
| Valores reales | Comparar M1/M2/M4 con la fixture QA, respuesta de FastApi y selección; nunca exigir 5/1/45 a datos no preparados | US1/US2/US4; SC-001/004/006 |
| Sin usuarios | Validar 0/0/vacío en el entorno dedicado; M3/M5 no disponibles | Edge Cases; SC-001/005/011 |
| Selector M2 | Recorrer total/día/semana/mes y revisar consulta, rótulos, fecha local del teléfono y aviso de período actual | FR-013–020; SC-004/006 |
| Conexión perdida | Cortar la conexión de QA después de un éxito y reintentar el mismo filtro; conservar resultado y fecha/hora con aviso, sin logout | US6.4; FR-040/041 |
| Recargar y logout | Datos analíticos desaparecen; recarga exige nuevas consultas tras restaurar la sesión de 001 | US6.5/7/10; SC-009/010 |
| Almacenamiento | Inspeccionar localStorage/sessionStorage/IndexedDB: ninguna analítica ni resultado persistido; la credencial de 001 puede usar su sessionStorage previsto | FR-040; SC-010 |
| 320/768/1280 px | Página sin scroll horizontal, tarjetas legibles, etiquetas largas que envuelven; solo el contenedor mensual futuro puede desplazarse | US7.1; FR-047; SC-008 |
| Solo teclado | Alcanzar y operar filtros, Actualizar/Reintentar y scroll local futuro; foco visible, orden lógico y mensajes de validación asociados | US7.2; SC-008 |
| Lector de pantalla | Leer títulos/ayuda/estados y tabla visible con las mismas unidades/períodos; barras decorativas no duplican la lectura | US7.3/4; FR-045; SC-007 |
| Mensajes y frescura | Última consulta por bloque, aviso de 12 horas, sin inferir hora de sincronización ni exponer detalles de caché | FR-041/049; SC-014 |

`jsdom` no hace layout ni rendering: las verificaciones de anchos, scroll, barras de longitud cero,
contraste, foco visible y lector de pantalla se hacen en navegador real. Axe y los mocks complementan
esa revisión; no la reemplazan ni demuestran el cálculo/SQL/caché de FastApi.

## 6. Casos condicionados antes de habilitar M3/M5

### M3: P2

Confirmar corrección implementada en FastApi y registrar la versión del contrato con su evidencia.
QA prepara el conjunto de la spec: Ana (12 años, dos días de 60/40 minutos), Bruno (14 años,
cuatro días de 120/100/80/100), Carla sin días y usuarios fuera del rango o sin edad. Incluye
las dos apps de Ana en un día, sin duplicar el registro usuario-día-app.

Consultar 10–15 en la API corregida y luego en el bloque habilitado: ambos deben representar
**75 min por usuario por día**, no 83,3, 71,4 ni 62,5. Verificar extremos inclusivos, rango inválido,
usuarios sin días fuera del cálculo y `null` cuando no exista población con días. Repetir cambios
de rango y reintento sin reutilizar datos de otra key. Esta evidencia real es condición para
SC-012 y la activación deliberada de FR-025; una respuesta MSW de 75 no acredita P2.

### M5: P7 y C-M5

Antes de definir expectativas definitivas, confirmar **C-M5**: la spec (FR-033) ya documenta el
comportamiento real (períodos acotados con corte inclusivo en hoy 00:00 local; `all` sin límites,
incluye hoy). Registrar si negocio acepta esa regla y los textos de interfaz. Este quickstart no
decide otro cálculo ni habilita M5 mientras C-M5 y P7 sigan abiertos.

Confirmar P7 implementado y registrar versión del contrato, incluida la zona de agrupación mensual.
QA prepara registros cerca de cortes locales de dos zonas IANA admitidas por la API, de forma que
al menos un período acotado tenga resultados esperados diferentes. Usar dos sesiones con esas
zonas guardadas al login; no cambiar el encabezado a una zona distinta de la sesión del panel.

Consultar el mismo período primero en zona A y luego en B con caché caliente. Cada resultado debe
coincidir con la expectativa de su zona. Repetir la ronda con orden B → A y una condición inicial
de caché conocida, preparada por el responsable de API mediante el procedimiento de QA.
No limpiar Redis ni usar endpoints internos desde el frontend. Una fixture que arroje valores
idénticos en ambas zonas no demuestra aislamiento por sí sola.

Después de cerrar C-M5/P7, verificar los cinco períodos, `all`, registros de hoy, registro exactamente
en el límite acordado, etiquetas cronológicas, meses omitidos, conteos enteros y nota de UTC si
corresponde. Comparar barras y tabla, y comprobar `X-Client-Timezone` de la sesión. La prueba con
caché real es condición de SC-013; mocks de encabezados correctos no cierran P7.

Hasta completar las condiciones de cada métrica, solo se valida su estado no disponible y ausencia
de consultas. Las verificaciones SC-012/013 se reportan como condicionadas y pendientes, sin
declararlas aprobadas ni obstaculizar la entrega independiente de M1/M2/M4.

## 7. Registro de cierre

Una ejecución final debe separar qué pasó en build/tipos/lint/pruebas simuladas, qué se verificó
contra FastApi y qué se revisó manualmente. Referenciar la matriz FR/US/SC del
[contrato de interfaz](contracts/dashboard-ui.md#7-evidencia-y-trazabilidad).
Si falta 001, P1 o un contrato condicionado, registrar esa dependencia y el caso pendiente.
La planificación actual no aporta resultados de ejecución ni certifica que el dashboard exista.

## 8. Ejecución por fases — 2026-10-16

- Prerrequisitos Spec Kit: feature 002 resuelto; checklist de calidad 23/23, sin modificar
  sus marcadores. No hay hooks de extensión. Se recuperó el prefijo T001–T060 de tasks.md
  desde el commit 89e2ec2, conservando el sufijo vigente y su excepción G-TOOLING.
- T001: la SPA 001, package-lock, scripts, guards, layout y tokens existen. Este checkout no
  tenía Node/npm en PATH ni node_modules; Node 24.14.0 portable (checksum oficial verificado)
  se preparó en .tools, ignorado por Git. Sin nuevas dependencias de runtime/testing.
- T002: snapshot y firma requestProtected existen. Se detectó que faltaba comprobar expiresAt
  antes de cada consulta (001:T034); se completó la corrección en el cliente de 001 con prueba
  de regresión, sin trasladar sesión/token/manejo de 401 a 002.
- T003: fixtures MSW analíticas explícitamente simuladas, contadores y respuestas con demora/error;
  integradas al harness existente tests/setup.integration.ts (no existe un setup.ts único).
- T004: 001 es responsabilidad C–FrontAdmin; P1 es C–APIAdmin con verificación D–QA.
  El backend no está en este checkout ni hay servicio/fixture QA identificados. P1 sigue sin
  evidencia real. El informe 001/backend-request-cors.md del 15/10 describe middleware
  condicional y configuración pendiente, contradiciendo documentos anteriores que decían
  middleware ausente. No se afirma el estado actual de un backend no inspeccionado.
- P2: C–APIAdmin/D–QA; M3 cerrada hasta fórmula usuario-día/usuario/población, todo el historial,
  edades inclusivas, deduplicación y evidencia real de 75 min (no 83,3/71,4/62,5), null/0
  y exclusión de usuarios sin edad/días. Ninguna evidencia nueva recibida.
- P7/C-M5: negocio/C–APIAdmin/D–QA; M5 cerrada hasta aislamiento de zonas y acuerdo de límites
  y buckets. Observación histórica: all incluye hoy y rangos acotados incluyen medianoche;
  no se toma una decisión de negocio ni se recalculan conteos en FrontAdmin.
- Q6: A–Android con C/D, abierta y no bloqueante. M2 usa «actividad registrada por la app».
- Verificación real y manual: pendiente. MSW no certifica CORS, SQL, Redis, responsive ni lector.
- Fase 2: 45 pruebas focalizadas aprobadas después de observar 4 suites ausentes y el fallo
  del chequeo de vencimiento. Estado, coordinador, validadores base y formatos implementados.
  Se corrigió además el ciclo de señal de sesión de 001 bajo StrictMode; el replay de efectos
  no debe abortar una generación todavía activa. La integración M1 bajo StrictMode pasa.
- Fase 3: 4 pruebas DOM de M1 aprobadas (5/0/inválido con reintento y StrictMode), junto con
  adaptador M1. La suite de 001 pasó en la corrida de transición; los únicos fallos de esa
  corrida fueron 2 casos nuevos de M2, añadidos antes de implementar su adaptador.
  El fallo aislado respecto de otro bloque se valida al incorporar M2 (T022).
- Fase 4: 62 pruebas focalizadas aprobadas (adaptadores M1/M2, filtros de calendario,
  dashboard y coordinador). Incluyen año ISO, semana inexistente, fechas imposibles/futuras,
  eco de selección, equivalencia de días de una semana y recuperación tras invalidación.
  T022 quedó verificada con fallo de M1 y éxito independiente de M2.
- Fase 5: 46 pruebas focalizadas aprobadas (estado, consultas, dashboard, sesión), más
  verificación posterior del refresco repetido y stale de null/vacío. 12 casos de sesión
  cubren ambos roles, anonimato, 401 concurrentes, logout/respuesta tardía, 401 viejo tras
  nuevo login, vencimiento, recarga sin recuperar analíticas, cambio de generación/administrador/
  zona y 403 sin logout. Los 3 casos iniciales de UI ausente fallaron antes de integrar
  Actualizar, hora por bloque y aviso de sincronización. Typecheck y lint pasan.
- Fase 6: M5 muestra su explicación, sin controles ni solicitudes, incluso ante un backend
  simulado con payload aparentemente válido. Se observó primero el fallo por bloque ausente;
  después pasaron las 36 pruebas de dashboard/coordinador/estado. T043–T051 siguen pendientes
  por G-M5. T042 documentada en este registro y contracts/analytics-api.md.
- Fase 7: 69 pruebas focalizadas aprobadas (52 de adaptadores y 17 DOM). M4 admite 0–5
  elementos, conserva pares/orden/nombres repetidos, rechaza desalineación/valores inválidos
  y listas de porcentajes. Barras y tabla usan el mismo resultado; cero no genera longitud
  positiva. Actualizar consulta M1/M2/M4. Antes de implementar fallaron 3 casos del adaptador
  ausente y 3 casos del bloque ausente. Typecheck y lint pasan.
- Fase 8: 18 pruebas del dashboard aprobadas. M3 muestra la definición diaria con igual peso,
  sin valores/controles/requests, incluso ante una respuesta simulada de 75. El caso falló por
  ausencia del bloque antes de integrar su explicación. T061–T069 siguen pendientes por G-M3.
- Fase 9: 17 pruebas focalizadas aprobadas (4 a11y y 13 de sesión/auditoría), con axe,
  etiquetas/errores asociados, recorrido de foco y acción de teclado, valores anunciados,
  cinco regiones y tabla equivalente. Se corrigieron dos fallos observados: indicador sin
  anuncio y pérdida del mensaje vacío al pasar a stale. CSS usa tokens, min-width: 0,
  una columna inicial y ajuste de nombres/valores completos. No se certifica layout con jsdom.
- T077, auditoría estática y de runtime simulado: solo M1/M2/M4 emiten consultas; pruebas de
  respuestas tardías/scope y gates verificadas. src/analytics y la UI no acceden a storage,
  tokens, SQL ni fetch propio, no tienen polling/retry automático ni fallback simulado.
  Inspección con rg y ESLint; MSW registra URLs, tests inspeccionan Storage.setItem y consola.
  Solo se escribe la sesión 001; sin analíticas en sessionStorage/localStorage ni credenciales
  en consola. No hay referencias a IndexedDB ni persistencia en URL. La UI usa textos propios
  sin APIAdmin/ETL/Redis/TTL/caché. Esto no sustituye la auditoría de red real de T076.

## 9. Pendientes de cierre de la entrega parcial

| Tarea | Estado / requisito para completarla |
|---|---|
| T073 | Parcial: navegador real a 320/768/1280 px, capturas revisadas, nombres largos, cero, foco y teclado verificados con API simulada (sección 11). Falta lector de pantalla y completar revisión de contraste/estados; no se marca completa. |
| T076 | Pendiente: identificar FastApi/fixture de QA, cerrar P1 con evidencia entre orígenes y recorrer sección 5 con ambos roles. Backend y cuentas de QA no disponibles en este checkout. |
| T078 | Parcial: cobertura y evidencia registradas aquí; checklist de calidad permanece bajo revisión. La skill .github/skills/speckit-implement/SKILL.md exige «do NOT modify checklist files or markers». No se modificó ni se presentó el checklist como cierre de implementación. |
| T043–T051 / T061–T069 | Futuras condicionadas: evidencia externa de P7/C-M5 y P2, respectivamente; no se ejecutaron ni habilitaron métricas. |

La entrega parcial de código no implica cierre completo de SC-001/008/012/013 ni autorización
de despliegue. La confirmación Q6 sigue abierta y no bloqueante. No se cambió backend/ETL.

## 10. Verificación final y cobertura — 2026-10-16

Entorno efectivo: Windows, Node 24.14.0, npm 11.9.0, React 18.3.1, TypeScript 5.6.3,
Vite 5.4.21 y Vitest 2.1.9. Dependencias instaladas con `npm ci` desde package-lock.json;
no se añadieron frameworks. El runtime portable local vive en .tools (ignorado por Git).
Vitest limita los workers a 2 para reducir presión de memoria de jsdom.

| Comando | Resultado observado |
|---|---|
| npm run typecheck | Aprobado; aplicación, tests y configuración sin errores. |
| npm run lint | Aprobado, sin errores ni warnings de ESLint. |
| npm run build | Aprobado; 93 módulos, JS 245,33 kB (79,56 kB gzip), CSS 5,43 kB. Incluye typecheck. |
| npm test -- --run | Aprobado; 22 archivos, 232 pruebas (146 unitarias y 86 de integración simulada), 94,63 s. Incluye regresiones de 001. |
| git diff --check | Sin errores de espacios/conflictos. |

Vitest conserva el aviso informativo existente de React Router sobre cambios futuros de v7;
no hubo errores de pruebas ni solicitudes MSW sin handler. El build se validó sin conectarse a
FastApi. No se ejecutaron correcciones de backend, ETL, pruebas SQL/Redis ni despliegues.
No existen hooks before/after_implement en .specify/extensions.yml (archivo ausente).

| Requisitos / criterios | Evidencia de esta entrega | Límite pendiente |
|---|---|---|
| FR-001–005, FR-040/042; SC-009/010 | analytics-session: ambos roles, anonimato, 401, vencimiento/logout, recarga, nuevo login y scopes. Auditoría de storage/consola y fuente. | Auditoría de navegador/API real T076. |
| FR-006–010/013–020; SC-003/004 | analytics-filters/adapters/queries y dashboard: calendario/ISO/eco, misma semana, inválido/restaurado, A→B→A y 20 respuestas desordenadas. | Contrastar filtros con fixture real T076. |
| FR-011/012/028–031; SC-001/005/006 | Adaptadores y DOM: 5/0/inválidos, 0–5 apps, repetidas/largas/decimales/cero, unidades/historial. | SC-001 requiere también API real con y sin usuarios. |
| FR-021–027/032–036; SC-011 | M3/M5 visibles, explicación comprensible y cero consultas/valores/controles operables incluso con payloads simulados. | Fórmula real P2, zonas P7 y acuerdo C-M5; SC-012/013 condicionadas. |
| FR-037–041; SC-002/005 | Carga independiente, retry local, refresh de tres métricas, deduplicación, red/stale de la misma key, null/vacío aislados y hora original. | Repetición de conexión/frescura con API real T076. |
| FR-043–049; SC-006/007/008/014 | Barras/tabla con mismas parejas, números es-AR, axe, roles/labels/errores/foco y textos sin jerga. CSS preparado para apilar y envolver desde 320 px. | T073: anchos/scroll/contraste/foco visual y lector reales. SC-008 no se certifica con jsdom. |

Resumen de tareas: **57 completadas, 21 pendientes**. De las pendientes, 18 son futuras
condicionadas y 3 corresponden a T073/T076/T078. El checklist de calidad inicial sigue 23/23
como artefacto de requisitos previo; sus casillas no representan validación de implementación.

## 11. Verificación adicional en Chrome real — 2026-10-16

El usuario confirmó que FastApi no está corriendo localmente ni está en este workspace.
T076/P1 y la evidencia externa de P2/P7/C-M5 siguen pendientes. Se ejecutó el dashboard
en Chrome headless con una API de pruebas identificada como simulada, sin dependencias nuevas.

Comando reproducible (Node 24): `node scripts/verify-dashboard-browser.mjs`. El script levanta
Vite y una API simulada temporales, usa un perfil aislado dentro de .tools y cierra sus procesos.
No modifica la configuración de la API real ni usa credenciales reales.

**Resultado: 16/16 comprobaciones aprobadas, código de salida 0.**

- Sin desborde horizontal de página/contenido a 320, 768 y 1280 px; scrollWidth coincide con
  clientWidth (305/753/1265, descontando la barra vertical del navegador). Capturas de los tres
  anchos inspeccionadas visualmente: nombres largos completos, etiquetas repetidas separadas,
  tabla legible y valores cero sin barra positiva; menú compacto y barra lateral según ancho.
- Teclado real mediante Chrome: Tab alcanza Menú; Enter abre; Escape cierra y devuelve el foco.
  Outline de foco presente. Tab alcanza Actualizar, selector y calendario; Enter en Actualizar
  produce exactamente tres consultas nuevas.
- Offline del navegador: se conserva valor/hora con aviso y sesión abierta. M3/M5 no consultan.
  Solicitudes protegidas llevan autenticación y zona de la sesión. Logout borra resultados y
  almacenamiento de credencial.
- La primera ejecución detectó que el script no enviaba el evento de Enter completo; se corrigió
  el harness y se repitió. No se modificó el código del frontend por un falso fallo del script.

Evidencia local (generada, ignorada por Git):
`.tools/qa-002-1792173331652/report.json` y `dashboard-320.png`, `dashboard-768.png`,
`dashboard-1280.png` en esa misma carpeta. El script vuelve a producir evidencia en una nueva
carpeta por ejecución. Se verificó su sintaxis con `node --check`.

**T073 permanece parcial:** este recorrido no equivale a usar un lector de pantalla ni cierra
todos los estados/contraste. Tampoco certifica CORS de FastApi, SQL, Redis, P2, P7 ni SC-012/013.
La guía [manual-checks.md](./manual-checks.md) explica qué ejecutar ahora y qué probar cuando
estén disponibles el backend y datos de QA, incluidos el ejemplo de 75 y los dos husos horarios.
