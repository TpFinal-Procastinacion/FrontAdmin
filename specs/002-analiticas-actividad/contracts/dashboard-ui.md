# Contrato de interfaz: dashboard de actividad y uso

**Fecha**: 2026-10-13. **Área**: C — Notificaciones + Admin.
**Estado**: diseño de Fase 1; no describe una aplicación ya implementada.
**Fuentes**: [spec](../spec.md), [research](../research.md), [modelo de datos](../data-model.md)
y contratos de sesión/rutas de 001.

## 1. Ruta y dependencia de 001

`/` reemplaza la bienvenida de 001 por `src/pages/DashboardPage.tsx`, dentro de su layout
privado. Solo se renderiza el dashboard con sesión vigente y perfil verificado. Lo pueden
consultar tanto `Admin` como `SUPERADMIN`; no se agrega otra autenticación ni otro manejo de tokens.
El título de página identifica el dashboard y su sección inicial se llama "Actividad y uso".
003 y 004 podrán añadir sus secciones sin que 002 implemente sus métricas.

La entrada React + TypeScript, el router, la sesión, el cliente HTTP, la configuración de URL y
los tokens CSS de 001 son dependencias previstas, todavía pendientes de implementación. El
dashboard JavaScript del prototipo no satisface este contrato. El CDN de Chart.js y sus helpers
no forman parte de la nueva entrada; 002 usa barras HTML/CSS, sin biblioteca adicional.

El dashboard recibe únicamente el snapshot de sesión necesario para sus consultas: generación,
identidad del administrador, zona IANA del login, vencimiento y rol. El token sigue siendo privado
del cliente de 001. El fin de sesión destruye las consultas y los resultados del dashboard.

## 2. Componentes y responsabilidades

Todos los componentes de esta tabla viven en `src/components/analytics/` y tienen extensión `.tsx`.
El estado y el coordinador descritos en el modelo de datos viven separados de la presentación.

La estructura prevista del dominio es `src/analytics/`: `types.ts`, `adapters.ts`, `queries.ts`,
`query-keys.ts`, `reducer.ts`, `AnalyticsProvider.tsx`, `availability.ts`, `filters.ts` y
`formatters.ts`. Son rutas de implementación futura; no se crearon módulos en esta fase.

| Componente | Responsabilidad observable |
|---|---|
| `MetricBlock` | Región identificada por su título, unidad, ayuda, filtro cuando corresponda, estado, contenido y última consulta; un bloque no espera a los otros |
| `MetricValue` | Indicador M1/M2 y futuro M3; formatea el dato validado y muestra la unidad sin inventar tendencias |
| `BlockState` | Carga, sin datos, vacío, error, resultado desactualizado y no disponible; mensajes en español y acción de reintento cuando corresponde |
| `QueryTimestamp` | "Última consulta: DD/MM/AAAA HH:MM" de la última respuesta correcta vigente del bloque y selección |
| `DataFreshnessNotice` | Aviso "Los datos se sincronizan desde la app cada 12 horas"; no supone conocer la última ejecución de la sincronización |
| `HorizontalBarChart` | M4: barras horizontales, en orden de la API, con nombre y minutos visibles |
| `MonthlyBarChart` | Futuro M5: columnas por mes de alta en orden cronológico, con etiqueta y conteo visibles |
| `DataTable` | Tabla visible de los mismos pares etiqueta-valor, unidad y alcance que el gráfico |
| `ActivePeriodFilter` | M2: total/día/semana/mes, controles de calendario y mensajes de validación |
| `AgeRangeFilter` | Futuro M3: atajos 10–15 y 16–20, mínimo/máximo y validación antes de consultar |
| `RegistrationPeriodFilter` | Futuro M5: los cinco períodos admitidos; sin fechas libres |

Los gráficos y la tabla consumen el mismo resultado normalizado. No calculan agregaciones ni
consultas; las diferencias de respuesta quedan en los adaptadores. `MetricBlock` tampoco hace
fetch por su cuenta: sus acciones llegan al coordinador único de consultas de la sesión.

## 3. Composición y controles iniciales

| Métrica | Contenido inicial | Controles y alcance |
|---|---|---|
| M1 | "Usuarios registrados", indicador entero y unidad "usuarios" | Sin filtros |
| M2 | "Usuarios activos", selección `total`, indicador entero y período escrito | Período solo de este bloque |
| M3 | "No disponible por ahora: el cálculo del promedio está en revisión" y definición esperada | Controles de edad inoperables; sin consulta ni valor hasta cerrar P2 |
| M4 | Top 5 de apps, barras horizontales y tabla | Sin filtros ni porcentajes |
| M5 | "No disponible por ahora: falta un ajuste para que los registros se cuenten según tu zona horaria" | Selector inoperable; sin consulta, barras ni valores hasta cerrar P7 y C-M5 |

El dashboard ofrece "Actualizar". Reconsulta los bloques habilitados con sus selecciones válidas
actuales; omite bloques con borrador inválido, conserva su validación y no consulta M3/M5 bloqueadas.
No reutiliza el filtro anterior como si fuera el actual. "Reintentar" repite solo el bloque con error
y una selección válida. Ambas acciones
son explícitas: no hay polling, reintento automático ni recarga por recuperar el foco.
Una segunda acción para la misma selección ya en vuelo comparte la consulta; el indicador de
carga informa el progreso. Consultas de bloques distintos pueden completarse independientemente.

M3/M5 muestran su explicación como texto accesible. Si se representan controles deshabilitados,
se asocian a esa explicación y no producen eventos de consulta; no hay un botón de reintento que
pretenda desbloquear el contrato. El administrador puede seguir usando las métricas habilitadas.

## 4. Filtros y correspondencia de resultados

El formulario distingue el borrador editable de la selección válida aplicada. La consulta solo
puede salir con una selección completa y válida. Un borrador inválido muestra el motivo junto al
campo y lo asocia mediante `aria-describedby`; el campo se marca inválido. Un borrador inválido
o una selección canónica diferente invalida las respuestas anteriores en vuelo. Dos días elegidos
de la misma semana ISO producen la misma key y conservan su solicitud/resultado, sin cancelar ni
duplicar. Si antes hubo invalidación, restaurar un filtro válido vuelve a consultar cuando su
petición ya fue cancelada, incluso si la key coincide con la última aplicada.
Puede conservarse un resultado correcto previo, identificado
con su selección anterior, como exige US2.5; no se lo rotula con el borrador inválido.

Al aplicar una selección nueva válida, el bloque muestra carga para esa selección. Los resultados
de otra selección no aparecen como sus datos ni como fallback si la nueva consulta falla.
Una respuesta solo modifica la vista si coinciden sesión/generación, key del filtro y requestId.
El selector no queda bloqueado por una consulta lenta; cambiarlo puede sustituir la consulta.

### M2: actividad

El período inicial es "Total" y no envía `period_key`. Los controles de día, semana y mes se
inicializan en el período actual del navegador. Se ofrecen controles de calendario/selección,
no texto libre que permita enviar una clave sin validar.

La selección completa válida se aplica automáticamente: cambiar el tipo de período usa el
actual, y completar/cambiar el control de día, semana o mes aplica su valor validado. No se añade
un botón Consultar a M2 ni se consulta una selección incompleta.

Para semana, se elige una fecha y se deriva su semana ISO lunes-domingo; la clave enviada es año
ISO y número de semana con dos dígitos, sin letra `W` (por ejemplo `2026-40`; `IYYY-IW` es el
patrón SQL con que la API compara). La etiqueta explicita semana, año y fechas de inicio/fin. El mes genera
`YYYY-MM` y el día `YYYY-MM-DD`. No se convierten las fechas de actividad a la zona del administrador.
Se rechazan períodos futuros; el período actual se admite con el aviso de que puede estar
incompleto hasta la próxima sincronización. Los campos futuros/incompletos no producen consultas.

El texto de ayuda dice "Usuarios con actividad registrada por la app en el período" y aclara
que la fecha es la local del teléfono del usuario. No afirma que "activo" pruebe apertura o uso
efectivo de la app mientras Q6 siga sin confirmar. `total` no se confunde con M1.

### M3: contrato futuro condicionado

Una vez habilitado deliberadamente, ofrece los atajos 10–15 y 16–20 y campos etiquetados de mínimo
y máximo. El rango inicial futuro 10–15 es una decisión técnica de interfaz, no una regla del
backend; ahora no hay controles operables ni valor. Los atajos aplican el rango válido. Los campos
personalizados son un borrador y requieren "Consultar" para aplicar ambos valores validados,
sin lanzar una consulta por cada tecla. Editar un borrador diferente al rango aplicado invalida
la consulta anterior en vuelo. Actualizar y Reintentar con un borrador válido pendiente aplican
ese rango como Consultar; con un borrador inválido omiten el bloque y explican el motivo.
Mientras un rango válido espera Consultar, el formulario indica «Rango pendiente de consulta»;
sale de carga y puede conservar solo un éxito anterior con su rango escrito. No queda esperando
una solicitud cancelada ni presenta esos datos como los del rango nuevo.
Solo admite enteros de 0 a 120 y mínimo menor o igual al máximo. No ofrece período temporal.
El resultado se rotula con el rango aplicado, "Todo el historial disponible" y
"min por usuario por día". `null` muestra "Sin datos para este rango"; cero es un valor válido.
El frontend no reproduce el cálculo de P2 a partir de otros endpoints.

### M5: contrato futuro condicionado

Una vez cerrado P7, aclarado C-M5 y registrado el contrato, inicia en `all` y ofrece:

| Valor | Rótulo |
|---|---|
| `last_week` | Última semana (7 días) |
| `last_month` | Último mes (30 días) |
| `last_3_months` | Últimos 3 meses (90 días) |
| `last_year` | Último año (365 días) |
| `all` | Todo el historial |

La zona IANA enviada es la guardada al login por 001. El título es "Registros por mes de alta",
no antigüedad de las cuentas. Un período válido se aplica automáticamente al cambiar el selector.
Se aclara que los meses sin registros no se muestran. Las notas
sobre inclusión de hoy, límite de medianoche y zona de agrupación se fijan con el contrato que
cierre C-M5/P7; este documento no resuelve la contradicción existente en la spec. Si el bucket
mensual sigue siendo UTC, la explicación lo indica en lenguaje simple, según FR-036.

## 5. Estados, mensajes y frescura

| Estado | Vista y acción |
|---|---|
| Carga sin resultado de esa selección | Indicador de carga nombrado; sin cifra provisional |
| Valor | Resultado validado, unidad, selección y última consulta; cero conserva su significado |
| Sin datos | Mensaje específico del `null` admitido; no aparece un cero |
| Serie vacía | Mensaje de ausencia de elementos; sin barras ficticias |
| Error de red sin resultado previo de esa key | "No se pudo conectar" y "Reintentar" |
| Error de red con éxito previo de esa key | Resultado anterior, "No se pudo conectar. Los datos pueden estar desactualizados", fecha/hora originales y "Reintentar" |
| 5xx o respuesta inválida | Solo error de ese bloque y "Reintentar"; no muestra cero ni fallback de datos conservados |
| 422 | Mensaje español de validación normalizado desde `detail` como lista o texto; "Reintentar" con selección UI válida, sin exponer detalles internos |
| 403 | "No tenés permiso para esta acción" en el bloque; conserva la sesión |
| No disponible | Explicación del contrato pendiente; sin cifras, consultas ni acciones que intenten consultar |

Un refresco del mismo filtro puede mantener sus datos mientras se indica que se está actualizando;
su timestamp no cambia hasta una nueva respuesta correcta y vigente. Los éxitos con `null` o serie
vacía también conservan su timestamp. Fallos, abortos, respuestas descartadas y lecturas de memoria
no actualizan "Última consulta". Los bloques nunca consultados no inventan una fecha.

El coordinador deduplica la misma petición incluso si StrictMode repite suscripciones/efectos;
desmontar una vista no equivale a destruir la sesión. Logout, expiración, 401 vigente o cambio de
administrador limpian todos los resultados y descartan respuestas tardías. El cliente de 001
comprueba la generación antes de tratar también los errores: un 401 de una sesión anterior no
cierra la nueva. Recargar elimina las analíticas de memoria, aunque 001 pueda restaurar su sesión.

Carga/actualización usan avisos cortos con anuncio `polite` por bloque; los errores se anuncian
cuando aparecen sin releer repetidamente todo el dashboard. Los estados se explican con texto,
no solo con color. Ningún mensaje menciona módulos internos, endpoints, ETL, Redis, TTL o caché.

## 6. Gráficos, tabla y adaptación a 320 px

`HorizontalBarChart` conserva cada fila y su orden, incluso si dos etiquetas son iguales.
"sin dato" se presenta como "No informado". El subtítulo de M4 explica:
"Promedio de minutos por día de uso de cada app, sobre todo el historial. No incluye los días
en que la app no se usó". No hay porcentaje de participación ni umbral de usuarios.

`MonthlyBarChart` usa columnas para los meses recibidos en orden cronológico. No rellena meses
ausentes, no agrega categorías, no cambia la zona del bucket ni modifica los conteos. Una serie
larga se desplaza en su contenedor identificado; el resto del bloque y su tabla siguen legibles.

Las barras se dimensionan proporcionalmente desde cero a partir de valores validados. Esa escala
es geometría de presentación, no otro resultado de negocio. Todos los valores siguen visibles
sin hover. Los valores cero tienen barra de longitud cero; no se impone una longitud mínima que
los haga parecer positivos. Si todos son cero, la escala evita dividir por cero y muestra los
valores cero. Una serie vacía usa el estado vacío, sin ejes ni barras de datos inventados.

`DataTable` permanece visible junto al gráfico. Su `caption` identifica métrica, unidad y filtro;
usa `th` con `scope` para asociar encabezados y datos. Las barras decorativas se pueden marcar
`aria-hidden` porque todos sus valores están disponibles en la tabla. No se oculta la tabla del
árbol accesible ni se sustituye por un tooltip, un JSON de depuración o un resumen incompleto.

Se usan `Intl.NumberFormat('es-AR')` para enteros y promedios con hasta un decimal, y el formato
de consulta definido en research R7. Valores y nombres no se truncan de forma que se pierda
información. Nombres largos pueden envolver; la tabla deja leer etiquetas repetidas por separado.

El layout hereda tokens de 001 y CSS Modules, apila tarjetas desde 320 px y permite encoger columnas
(`min-width: 0`). No copia el mínimo de 330 px ni los colores oscuros del prototipo. El foco es
visible en botones, campos y región desplazable. Los filtros mantienen orden lógico de teclado;
el scroll interno mensual se puede operar con teclado y tiene nombre accesible.

## 7. Evidencia y trazabilidad

| Comportamiento | Historias / requisitos | Criterios de éxito | Verificación |
|---|---|---|---|
| Ruta privada, ambos roles y limpieza de sesión | US6; FR-001–005, FR-040, FR-042 | SC-009, SC-010 | Integración simulada y API real con 001 |
| M1/M2/M4 correctos, cero/vacío/error | US1, US2, US4; FR-011–020, FR-028–031, FR-038 | SC-001, SC-004–006 | Adaptadores + API real con fixture QA |
| Consultas independientes, reintento y actualización | US6; FR-003, FR-039 | SC-002 | MSW, conteo de llamadas por bloque |
| Filtros, carreras y respuestas fuera de sesión | US2.5/6, US6.7/9/10; FR-007–009, FR-040, FR-042 | SC-003, SC-004, SC-009 | MSW, 20 cambios y respuestas retrasadas |
| M3/M5 bloqueadas y sin llamadas | US3.1, US5.1–3; FR-023–025, FR-036, FR-049 | SC-006, SC-011, SC-014 | MSW y recorrido manual |
| Barras/tabla, unidad y formato | US4, US7; FR-043–046, FR-048 | SC-006, SC-007 | RTL/axe + lector de pantalla |
| 320/768/1280 px y teclado | US7; FR-047 | SC-008 | Navegador real; jsdom no certifica layout |
| M3 correcto tras P2 y M5 aislado tras P7/C-M5 | US5.4–13, US3.2–9; FR-021–027, FR-032–036 | SC-012, SC-013 | Integración real condicionada, no mocks solos |

Los procedimientos y la separación entre pruebas simuladas, reales y manuales están en
[quickstart](../quickstart.md). Este contrato no afirma que esas verificaciones se hayan ejecutado.
