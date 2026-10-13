# Research: 002-analiticas-actividad

**Fecha**: 2026-10-13. **Área**: C — Notificaciones + Admin.
Fase 0 de `/speckit.plan`. Decisiones técnicas para este diseño; no certifican implementación,
ratificación de la constitution ni cierre de contratos externos.

## R1. Base existente y herramientas heredadas

**Decisión**: extender la SPA React + TypeScript de 001; reutilizar Vite, React Router,
CSS Modules, tokens, SessionProvider y cliente HTTP. No agregar dependencias de runtime en 002.
Las versiones previstas por 001 (React 18, TypeScript 5.x, React Router 6, Vite 5) son su baseline
documental: no se actualizaron ni se instalaron durante este plan. La compatibilidad efectiva y
las versiones exactas serán las del package.json/lockfile que entregue 001.

**Razón**: el prototipo (index.html y src/*.js) usa router hash, sesión en
localStorage y Chart.js 4.4.4 por CDN. No hay package.json ni lockfile de la SPA prevista.
El plan de 001 mezclaba contenido con la plantilla; se saneó el 2026-10-13 y sus decisiones
coinciden con research.md, data-model.md, contratos y tasks.md de 001. La migración de entrada,
configuración y autenticación pertenece a 001; 002 reemplaza HomePage por DashboardPage en `/`.
El prototipo no se importa desde la nueva entrada ni se considera 001 implementado. Desde el
2026-10-13 está en `prototypes/legacy/`, fuera del punto de entrada y del build (001 R11).

**Alternativas**: extender el dashboard.js temporal contradice React/TS, sesión y métricas
bloqueadas; crear otra SPA o autenticación duplicaría contratos ya definidos.

## R2. Backend de referencia y CORS

**Decisión**: usar APIAdmin/FastApi como referencia de contratos, según la spec y el documento
compartido. APIAdmin/Api es otra copia con contratos de autenticación distintos; su CORS no
certifica el de FastApi. P1 queda pendiente en el target hasta implementación y comprobación real.

**Razón**: FastApi/service/app/main.py no registra CORSMiddleware. Api/service/app/main.py sí
registra middleware con allow_origins=["*"]. Esto contradice la afirmación de CORS aplicado en
las specs 001/002 y docs/features.md, mientras docs/contrato-apiadmin.md §13 aún lo marca pendiente.
Se registra la discrepancia; no se modifica el backend ni se presume que el servicio en ejecución
corresponda a una de las copias. Las consultas desde navegador contra FastApi dependen de P1.

**Alternativas**: elegir Api por tener CORS obligaría a revalidar todos sus contratos; un proxy
que oculte el problema no demuestra el contrato entre orígenes previsto. No se introduce aquí.

## R3. Gráficos sin dependencia adicional

**Decisión**: componentes React con barras HTML/CSS: HorizontalBarChart para M4 y
MonthlyBarChart para M5 cuando se habilite. Biblioteca adicional: ninguna.
DataTable visible ofrece los mismos datos, unidad y período. Las barras decorativas pueden
ocultarse del árbol accesible para evitar duplicar la lectura. No se dibujan histogramas.

**Razón**: se necesitan cinco barras de apps y una serie mensual simple, sin zoom, varias
series ni interacción dependiente del hover. Usar geometría proporcional desde cero solo
formatea la presentación; no cambia el valor ni crea porcentajes de negocio. Valores cero
mantienen su etiqueta y barra de longitud cero. Nombres largos envuelven; solo la región mensual
puede desplazarse horizontalmente, con nombre accesible y control por teclado, desde 320 px.

**Alternativas verificadas**:

| Alternativa | Capacidad | Motivo para no incorporarla en 002 |
|---|---|---|
| Chart.js | Barras horizontales y adaptación de canvas | Ciclo de vida imperativo y accesibilidad adicional; conservar el CDN del prototipo no evita la tabla exigida |
| Recharts | Componentes React/SVG y ResponsiveContainer | Añade una dependencia para dos visuales sencillos; la alternativa textual sigue siendo necesaria |

Las capacidades se contrastaron con documentación oficial de [Chart.js: barras](https://www.chartjs.org/docs/latest/charts/bar.html),
[accesibilidad](https://www.chartjs.org/docs/latest/general/accessibility.html) y
[Recharts: BarChart](https://recharts.github.io/en-US/api/BarChart/).
La alternativa HTML sigue las guías W3C de [gráficos y descripciones](https://www.w3.org/WAI/tutorials/images/complex/),
[tablas](https://www.w3.org/WAI/tutorials/tables/one-header/) y
[reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html).

## R4. Estado y consultas

**Decisión**: React Context + reducer puro para resultados y estados; un coordinador de consultas
con registro inFlight en memoria, separado de los datos serializables. Una key canónica por
métrica/filtro y un scope por generation/adminId/timezone. Como máximo una consulta vigente por
bloque; misma key en vuelo se comparte. Una selección canónica distinta o inválida invalida
requestId y aborta la anterior. Un cambio de borrador que conserva la misma semana/filtro válido
no cancela ni duplica su consulta. Restaurar un filtro válido después de una invalidación vuelve
a consultar si ya no existe su petición, aunque sea la misma key aplicada anteriormente.
Solo se aceptan respuestas cuyo scope, key y requestId siguen vigentes.

**Razón**: cinco bloques independientes no justifican Redux, Zustand ni TanStack Query.
ensureLoaded es idempotente: suscripciones o efectos repetidos, incluido StrictMode, no inician
la misma consulta en vuelo. El coordinador pertenece al ciclo de sesión, no al montaje de cada
tarjeta. La limpieza de un efecto de vista solo desuscribe; el fin real de sesión destruye el
coordinador y los resultados. No hay polling, refetch al enfocar, reintentos automáticos ni TTL
del cliente. Actualizar y Reintentar son acciones explícitas; no se rechaza una actualización
por tener un resultado en memoria, solo se evita duplicar una solicitud ya en vuelo.

El patrón se apoya en [reducer y Context de React](https://react.dev/learn/scaling-up-with-reducer-and-context)
y en la recomendación de descartar respuestas obsoletas y deduplicar consultas de
[efectos de React](https://react.dev/learn/synchronizing-with-effects).

**Alternativas**: fetch dentro de cada tarjeta reparte los controles de carrera; una biblioteca
de server state necesita desactivar comportamientos automáticos que este alcance no requiere.

## R5. Memoria, filtros y sesión

**Decisión**: conservar el último éxito de cada key, incluidos null y serie vacía, con consultedAt
epoch ms. Se muestra como desactualizado solo ante fallo de red de la misma key. El timestamp
se toma después de validar una respuesta vigente; ni error, aborto ni relectura de memoria lo
actualizan. No se persisten analíticas ni se mezcla esa memoria con el sessionStorage de 001.

**Razón**: Q3/FR-040 exige borrar al recargar, logout, expiración o cambio de administrador.
Se separan draftFilter y selección válida aplicada: un borrador inválido no consulta y puede
conservar el último resultado con rótulo de su período anterior (US2.5). Una selección nueva
válida que falla jamás toma datos de otra key (US6.9). La selección inválida también invalida
las respuestas anteriores en vuelo.

**Integración mínima**: snapshot de sesión autenticada con generation, adminId, timezone,
expiresAt y rol; token privado en el cliente 001. El cliente comprueba la generación antes de
procesar éxito, error o 401: un 401 tardío de otra sesión no debe cerrar la nueva. Timezone es la
IANA guardada al login, no una lectura distinta del navegador por consulta.

**Alternativas**: persistencia, claves sin sesión, o fallback entre filtros violan los requisitos.

## R6. Tipos y validación

**Decisión**: DTOs de entrada unknown, guards explícitos y tipos discriminados por métrica,
filtro y resultado. Conteos Number.isSafeInteger >= 0; promedios number finito >= 0, o null solo
donde el contrato lo admite. No se coercionan strings numéricos, null ni campos ausentes a cero.
Series requieren arrays de igual longitud, etiquetas válidas y valores válidos, también vacías.

**Razón**: M2 tiene dos formas y su OpenAPI no declara schema 200 útil; ErrorResponse tampoco
representa correctamente todos los 422. Los adaptadores deben comprobar período/rango devuelto
contra la solicitud. `4.0` es un entero válido en JSON/JavaScript; `4.5` no es un conteo válido.
Las categorías M4 repetidas se conservan por posición, sin agrupar por nombre.

**Alternativas**: generar tipos exclusivamente desde OpenAPI omite las validaciones reales;
Zod u otro validador añade una dependencia innecesaria para cinco respuestas pequeñas.

## R7. Fechas, semanas y formato

**Decisión**: Intl.NumberFormat('es-AR') para enteros y promedios con hasta un decimal;
Intl.DateTimeFormat('es-AR') con formato DD/MM/AAAA HH:MM para consultedAt. Fechas de actividad
son claves de calendario sin zona; no usar new Date('YYYY-MM-DD') para trasladarlas a la zona
del admin. Selectores generan day YYYY-MM-DD, month YYYY-MM y week como año ISO + número de
semana ISO con dos dígitos, sin la letra W (por ejemplo 2026-40). IYYY-IW es el patrón to_char
de PostgreSQL con que la API compara, no un texto que el panel envíe.

**Razón**: input type=week tiene [disponibilidad limitada documentada por Mozilla](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/input/week).
Elegir día con control de calendario y derivar la semana ISO lunes-domingo evita depender de ese
control. M2 aplica automáticamente selecciones completas y válidas, también M5 cuando se habilite;
M3 futuro aplica atajos y usa borrador + «Consultar» para campos propios. La representación
interna usa componentes de calendario; operaciones ISO usan UTC como herramienta aritmética,
sin cambiar la semántica del día del teléfono. Casos obligatorios: 2027-01-01 -> 2026-53,
fin/inicio de año, febrero bisiesto y semana 53 inválida. Hoy viene del navegador, como la spec.
El mes de M5 se formatea desde YYYY-MM, sin reconvertir su bucket de zona. Para producir exactamente
DD/MM/AAAA HH:MM, el formatter compone las partes de Intl.DateTimeFormat.formatToParts; no depende
del separador de fecha/hora que el navegador agregue por defecto.

**Alternativas**: texto libre permite claves que la API convierte en cero; una biblioteca de
fechas no se justifica por estas conversiones acotadas. La API Web Intl se documenta en
[ECMA-402](https://tc39.es/ecma402/#numberformat-objects).

## R8. Contratos pendientes y alcance parcial

**Decisión**: M3/P2 y M5/P7 permanecen bloqueadas, sin consultas, valores ni controles operables.
Registro de disponibilidad cerrado por defecto, con referencia documental de contrato y
evidencia requerida antes de un cambio frontend deliberado. OpenAPI info.version=1.0.0 no prueba
el cierre. No se adivina el cálculo desde la forma JSON ni se hacen probes de disponibilidad.

**Razón**: P2 sigue promediando filas app-día; P7 sigue omitiendo timezone en la key del servidor.
M5 además tenía una contradicción all/hoy: desde el 2026-10-13 la spec (FR-033) documenta el
comportamiento real (acotados cortan en hoy 00:00 inclusive; all incluye hoy). C-M5 queda como
confirmación de negocio de si esa regla es la deseada, sin redefinir el cálculo. Q6 sigue
sin confirmación Android y no bloquea M2 con el texto provisional acordado.

**Alternativas**: mostrar el valor actual de M3 con otra etiqueta o advertir sobre P7 no satisface
la spec. Corregir APIAdmin/ETL en esta fase está fuera de la autorización.

## R9. Verificación

**Decisión**: heredar Vitest + RTL + user-event + MSW + vitest-axe de 001. Pruebas unitarias para
adaptación, filtros, formato y reducer; integración simulada para concurrencia y sesión;
integración real contra FastApi para valores/contratos; revisión manual en navegador para layout,
teclado y lector de pantalla. No agregar otro framework de pruebas en 002. La instalación de
estas herramientas depende del gate G-TEST de 001 (Principio VIII).

**Razón**: jsdom no certifica dimensiones ni layout real
([limitación documentada](https://github.com/jsdom/jsdom/blob/main/README.md)). Los mocks no
demuestran SQL ni aislamiento de caché: P2 requiere el conjunto real con resultado 75 y P7
dos zonas con caché caliente en ambos órdenes. P1 condiciona las pruebas entre orígenes.

**Alternativas**: Playwright queda fuera del alcance actual de 001; axe por sí solo no demuestra
operación por teclado ni responsive. Quickstart separará evidencia pendiente de ejecutada.

## Cierre de Fase 0

Se resolvieron las decisiones técnicas necesarias para diseñar la entrega parcial. P1, P2, P7,
C-M5 y Q6 son dependencias o aclaraciones externas identificadas; no se declaran cerradas.
La autorización del usuario del 2026-10-13 permite planificar partes independientes aunque sigan
bloqueadas métricas; el Constitution Check registra esa excepción al TODO previo a /plan.
No se instalaron dependencias ni se ejecutaron pruebas funcionales ni se modificó código.
