> Revisión 19/11/2026: M3/M5 habilitadas. La fórmula, zona de buckets, intervalo temporal y habilitación pendientes en este contrato quedan reemplazados por [la decisión implementada](../../../docs/analiticas-habilitadas-2026-11-19.md).

# Contrato consumidor: analíticas de actividad y uso

**Feature**: `002-analiticas-actividad`. **Fecha de revisión**: 2026-10-13.
**Área consumidora y responsable de APIAdmin**: C — Notificaciones + Admin.
**Validación independiente**: D — QA. **Estado**: implementación parcial iniciada el 2026-10-16;
evidencia simulada en quickstart.md §8, sin certificación de API real.

**Dependencias revisadas el 2026-10-16 (T004/T042/T060)**: no se recibió evidencia externa
para P2, P7 ni C-M5; habilitación M3/M5 sigue false y revisión null. Los propietarios y
criterios de cierre de la última tabla siguen vigentes. Q6 sigue con A–Android, no bloqueante.
001 entrega snapshot/cliente/guards/layout; su chequeo previo de vencimiento se completa como
corrección 001:T034 al integrar 002. P1 necesita comprobación desde navegador contra FastApi:
el informe de 001 del 15/10 describe middleware condicional/configuración pendiente, mientras
los documentos del 13/10 describían middleware ausente. El backend no está disponible en este
checkout; esta implementación no certifica ninguno de esos estados como actual.

Este documento fija el consumo de los cinco bloques de la spec, distingue el comportamiento
observado en el repositorio de las correcciones requeridas y define las condiciones de
habilitación. No modifica APIAdmin, ETL, la spec ni el contrato compartido. La autorización del
usuario permite planificar M1/M2/M4 y los estados no disponibles de M3/M5 mientras persisten
dependencias externas.

## Fuentes y autoridad

- Spec: `../spec.md`, FR-001 a FR-049 y decisiones Q1 a Q6.
- Decisiones del diseño: `../research.md`, R2, R4 a R8 y R9.
- Contrato compartido: `../../../docs/contrato-apiadmin.md`, §1, §5, §6, §9 a §13 y §15.
- Snapshot OpenAPI: `../../../docs/openapi-apiadmin.json`, `info.version = 1.0.0`.
- Código de referencia: `../../../../APIAdmin/FastApi/service/app/`:
  `routers/analytics_router.py`, `dto/analytics_dto.py`, `services/analytics_service.py`,
  `repositories/analytics_repository.py`, `core/timezone.py`, `core/security.py`,
  `cache/analytics_cache.py`, `config.py` y `main.py`.

`APIAdmin/FastApi` es el target de referencia. `APIAdmin/Api` es una copia alternativa con
diferencias de autenticación y CORS; su middleware no demuestra soporte en FastApi. La revisión
de archivos tampoco certifica qué copia está sirviendo un proceso local.

El OpenAPI actual no define un schema 200 útil para M2 y declara algunos errores como
`detail: string` aunque los 422 pueden llevar listas. Por ello se reciben payloads `unknown`
y se validan antes de incorporarlos al estado. La versión `1.0.0` por sí sola no demuestra el
cierre de P2/P7.

## Reglas comunes del consumidor

La base URL proviene de la configuración de 001. Todas las rutas siguientes son `GET` bajo
`/api/admin/analytics`, con `Authorization: Bearer <token opaco>`; Admin y SUPERADMIN acceden
por igual. El router solo exige una sesión válida. No se envían secretos internos ni se accede
a otras capas del flujo analítico.

Las responsabilidades previstas se ubican en:

| Archivo futuro | Responsabilidad |
|---|---|
| `src/analytics/types.ts` | DTOs validados, resultados, filtros y tipos de errores; no confiar en un cast de `unknown` |
| `src/analytics/adapters.ts` | Validar payloads y metadatos devueltos contra la solicitud; adaptar las formas de M2 y las series |
| `src/analytics/availability.ts` | Registrar disponibilidad y evidencia de cierre; M3 y M5 deshabilitadas inicialmente |
| `src/analytics/query-keys.ts` | Claves canónicas por métrica y selección; scope de sesión separado |

Estos nombres describen el diseño; no implican que los archivos o contratos de 001 ya existan.
Se reutilizan su cliente HTTP, sesión, tratamiento de 401/403, URL base y zona IANA del login.

### Validación numérica y de series

- Conteo: `typeof value === 'number'`, `Number.isSafeInteger(value)` y `value >= 0`.
  `4.0` es válido; `4.5`, valores negativos, no finitos o fuera del rango seguro son inválidos.
- Promedio: número finito y no negativo. `null` es válido únicamente para M3, donde representa
  ausencia de usuarios con datos. No se normaliza a cero.
- Strings numéricos, booleanos, campos ausentes y otros tipos son respuestas inválidas; no se
  aplica coerción. La decisión R6 se limita a estas cinco métricas: la normalización de edad
  promedio documentada en el contrato compartido corresponde a otra feature.
- `labels` y `values` deben ser arrays presentes con la misma longitud; los valores se validan
  según la métrica. Una serie vacía requiere ambos arrays vacíos. Ningún error se transforma
  en serie vacía.
- Las etiquetas deben ser strings; no se convierten otros tipos a texto ni se sustituyen
  etiquetas ausentes. M4 requiere nombres no vacíos; M5 requiere meses válidos `YYYY-MM`.
- `percentages` puede faltar o ser `null`, según el schema actual. M4/M5 no aceptan una lista
  de porcentajes como parte de este contrato y no la calculan en el front.
- Un campo adicional no redefine el significado de la respuesta. Los campos necesarios y los
  metadatos de período/rango se validan; no se interpreta una forma JSON como señal de cierre.

El formato visual usa `es-AR`: conteos enteros, promedios con hasta un decimal y sus unidades.
El adapter conserva el valor recibido; formatear y ordenar una serie temporal no recalcula
agregaciones. `"sin dato"` se presenta como `"No informado"` en M4 sin alterar el valor.

### Solicitudes, memoria y hora de consulta

La selección validada determina la query key; el scope incorpora generación de sesión,
identidad del administrador y zona IANA. La zona no se transforma en filtro de M2. Cada
respuesta necesita coincidir con scope, key y requestId vigentes antes de mostrar valores,
procesar errores o actualizar `consultedAt`.

El último éxito validado de cada key, incluidos `null` y series vacías, se conserva únicamente
en memoria. Ante fallo de conexión solo se reutiliza el resultado de esa misma key con aviso
de desactualización y timestamp original. Se elimina al recargar, logout, expiración o cambio
de administrador. No se guarda en localStorage, sessionStorage ni IndexedDB. Un filtro nuevo
que falla no recibe resultados del anterior.

"Última consulta" es la hora local de recepción de la última respuesta vigente y validada;
no representa la última sincronización ni el TTL. El texto fijo de sincronización cada 12
horas no implica tiempo real. Actualizar/Reintentar repiten consultas habilitadas con la
selección actual; no ejecutan el ETL ni evitan la caché del servidor.

## M1 — Usuarios registrados (A1)

**Disponibilidad inicial**: habilitada, condicionada a sesión válida y conectividad.

```http
GET /api/admin/analytics/users/total
Authorization: Bearer <token>
```

Sin parámetros ni filtros. Respuesta observada:

```json
{ "total_users": 5 }
```

Población: filas de `dim_users`, usuarios de la app; los administradores no se cuentan.
Fórmula: `COUNT(*) FROM dim_users`. Unidad: usuarios. El campo `total_users` es obligatorio,
conteo seguro no negativo; 0 es un resultado válido. Ausencia, `null` o tipo inválido producen
error del bloque. Visualización: indicador; no se infiere tendencia ni relación con M2.

Evidencia: repository `analytics_repository.py:13`, router `analytics_router.py:38`, DTO
`analytics_dto.py:135`, service `analytics_service.py:34`. TTL actual: 600 s, invisible en UI.

## M2 — Usuarios activos (A2)

**Disponibilidad inicial**: habilitada. **Aclaración externa**: Q6, no bloqueante con la
definición provisional acordada.

| `period` | `period_key` enviado | Ejemplo |
|---|---|---|
| `total` | Se omite | `?period=total` |
| `day` | Fecha válida `YYYY-MM-DD` | `?period=day&period_key=2026-10-01` |
| `week` | Año ISO y número de semana ISO, dos dígitos, sin `W` (patrón SQL de la API: `IYYY-IW`) | `?period=week&period_key=2026-40` |
| `month` | Mes válido `YYYY-MM` | `?period=month&period_key=2026-10` |

Los selectores generan claves de calendario; no existe texto libre para `period_key`. Se
validan fechas reales, semana ISO existente y ausencia de períodos futuros según hoy en el
navegador. El año ISO puede diferir del calendario: `2027-01-01` pertenece a `2026-53`.
Seleccionar una semana desde un día no transforma las fechas de actividad a la zona del admin.
Default: `total`; los controles de día/semana/mes empiezan en el período actual.

Respuestas observadas:

```json
{ "active_users": 1 }
```

```json
{ "period": "week", "period_key": "2026-40", "active_users": 1 }
```

Para total se admite la forma sin `period`/`period_key`. Si aparece `period`, debe ser el
string `total`; `period_key` debe faltar o ser `null`. Para los otros períodos,
ambos campos son obligatorios y deben coincidir exactamente con la selección enviada.
En ambas formas `active_users` es un conteo seguro no negativo; el adapter produce un mismo
tipo de resultado que incluye la selección validada de la solicitud. Nunca reconstruye la
selección desde un payload de otra petición.

Población: usuarios distintos con al menos un registro en `fact_user_activity` que coincide
con la clave. Fórmula: `COUNT(DISTINCT user_id)`; total usa todo el historial. El total de
activos no equivale al de registrados. Unidad: usuarios. La fecha es la del documento
`activity/{fecha}` producido por la app, correspondiente al calendario del teléfono; APIAdmin
no aplica zona del administrador.

La UI dice "Usuarios con actividad registrada por la app en el período" y avisa cuando el
período incluye hoy. Q6 tiene propietario A — Android: confirmar el evento que crea ese
documento antes de presentar "abrir" o "usar" como significado verificado. No bloquea M2.
Visualización: indicador; el contrato no ofrece una serie temporal.

El backend requiere `period_key` cuando `period != total` y valida el enum, pero una clave mal
formada puede responder 200 y cero. La validación del consumidor previene esa consulta.
P9 no bloquea el diseño: se valida explícitamente el payload en lugar de depender del schema
200 vacío del OpenAPI.

Evidencia: router `analytics_router.py:49`, DTO `analytics_dto.py:37`, repository
`analytics_repository.py:18` y `:45`, service `analytics_service.py:39` y `:45`. TTL: 300 s.

## M3 — Tiempo de pantalla por rango de edad (A3)

**Disponibilidad inicial**: `false`, dependencia P2. No enviar solicitudes, mostrar números
ni ofrecer controles operables. Mensaje: "No disponible por ahora: el cálculo del promedio
está en revisión"; acompaña la definición esperada en lenguaje comprensible.

Contrato de transporte observado, previsto para consumo únicamente tras habilitación:

```http
GET /api/admin/analytics/screen-time/age-range?min_age=10&max_age=15
Authorization: Bearer <token>
```

```json
{ "age_range": "10-15", "avg_minutes": null }
```

Ambos parámetros son obligatorios. El backend acepta enteros >= 0, `min_age <= max_age`, con
extremos inclusivos. La UI limita ambos a 0–120, coherente con el ETL, y ofrece los atajos
10–15 y 16–20. No existe parámetro temporal. Una vez habilitada, `age_range` debe ser
exactamente `${min_age}-${max_age}` para la selección enviada; `avg_minutes` debe ser número
finito >= 0 o `null`, con campo presente.

**Cálculo observado, que no cumple D1**: `AVG(fap.minutes_used)` por fila app-día, unida a
`dim_users` y filtrada por `age BETWEEN min_age AND max_age`. Usa todo el historial, pero no
suma apps por usuario/día ni da igual peso a cada usuario. No se muestra ese resultado con
otra etiqueta ni se corrige en el frontend.

**Cálculo requerido para cerrar P2**:

1. Para cada usuario y día con datos, sumar minutos de todas sus apps; cada registro
   usuario-día-app cuenta una sola vez.
2. Promediar los totales diarios de cada usuario sobre sus propios días con datos.
3. Promediar esos promedios entre usuarios del rango, con igual peso por usuario.

Población requerida: usuarios con edad informada en el rango inclusivo y al menos un día
registrado. Usuarios sin días quedan fuera; días ausentes no se imputan como cero. Ningún
usuario elegible implica `avg_minutes = null`; un promedio de 0 sigue siendo válido.
Unidad requerida: minutos por usuario por día. Alcance v1: todo el historial disponible.
No hay filtro temporal ni adaptación aproximada. Visualización futura: indicador con rango,
unidad y leyenda de alcance.

Evidencia actual: repository `analytics_repository.py:53`, DTO `analytics_dto.py:51` y `:145`,
router `analytics_router.py:62`, service `analytics_service.py:50`. TTL: 600 s.

## M4 — Top 5 de apps (A6)

**Disponibilidad inicial**: habilitada. Sin parámetros, filtros ni mínimo de usuarios por app.

```http
GET /api/admin/analytics/apps/top5
Authorization: Bearer <token>
```

```json
{ "labels": ["Instagram", "sin dato"], "values": [45.0, 20.0], "percentages": null }
```

Se validan arrays de igual longitud, de 0 a 5 elementos; nombres string no vacíos y promedios
numéricos finitos >= 0. Valores y etiquetas permanecen emparejados por posición. Se conserva
el orden recibido: promedio descendente, desempate por `app_label` ascendente en el SQL.
El frontend no reconstruye un top alternativo ni añade apps ficticias; tampoco infiere el
desempate del nombre de presentación, que puede reemplazar etiquetas NULL.

Población: registros usuario-día de cada `package_name`, sobre todo el historial. Fórmula:
`AVG(minutes_used)` por paquete; etiqueta `MAX(app_label)`, NULL se convierte en `"sin dato"`.
No incluye días sin uso registrado. Unidad: minutos por día de uso, promedio por registro
usuario-día de cada app; no equivale al promedio diario total de pantalla de cada usuario.

Visualización: barras horizontales y tabla con los mismos valores. El subtítulo explica
alcance histórico y exclusión de días sin uso. Se muestran todas las apps recibidas, hasta
cinco; cero elementos implica vacío. Si dos etiquetas son iguales, incluidas dos
`"sin dato"`, se conservan dos filas/barras con identidad por posición. No se agrupa por
nombre. El endpoint no devuelve `package_name`; esa mejora no bloquea M4.

Evidencia: repository `analytics_repository.py:64`, service `analytics_service.py:56`,
router `analytics_router.py:73`, DTO `analytics_dto.py:83`. TTL: 600 s.

## M5 — Registros por mes de alta (A10)

**Disponibilidad inicial**: `false`, dependencias P7 y aclaración C-M5. No enviar solicitudes,
mostrar barras/valores ni permitir operar el selector. Mensaje: "No disponible por ahora:
falta un ajuste para que los registros se cuenten según tu zona horaria".

Transporte observado, previsto para consumo únicamente tras habilitación:

```http
GET /api/admin/analytics/registration-period?period=last_year
Authorization: Bearer <token>
X-Client-Timezone: America/Argentina/Buenos_Aires
```

```json
{ "period": "last_year", "labels": ["2026-08", "2026-09"], "values": [2.0, 3.0], "percentages": null }
```

Enum: `last_week`, `last_month`, `last_3_months`, `last_year`, `all`; default `all`. El header
usa la zona IANA conservada en la sesión de 001. El backend cae al default/UTC sin avisar si
falta o es inválido; el consumidor no omite la zona ni usa un alias no validado al login.
No se envían fechas libres. Los cuatro períodos acotados usan 7/30/90/365 días, respectivamente.

Tras habilitar, `period` es obligatorio y debe coincidir con la solicitud. Cada etiqueta debe
ser un mes real `YYYY-MM`; no se permiten buckets duplicados. `values` contiene conteos
seguros >= 0 y tiene la misma longitud. La serie se ordena cronológicamente manteniendo los
pares; no se agregan meses ni ceros. Ambos arrays vacíos implican vacío. Meses se formatean
desde sus componentes, sin reinterpretar el bucket en otra zona.

Población observada: usuarios con `registered_at` no nulo, dentro de límites si existen.
Fórmula: `COUNT(*)` por mes de registro. Unidad: usuarios por mes de alta. Visualización
futura: barras mensuales y tabla; no distribución por antigüedad de cuenta ni histogramas.
Incluso el filtro de siete días devuelve buckets mensuales parciales, no semanas. Los meses
sin registros no se devuelven y una nota lo aclara.

### Comportamiento observado y aclaración C-M5

Los períodos acotados calculan `[hoy 00:00 local - N días, hoy 00:00 local]`. El SQL compara
`registered_at >= since` y `registered_at <= until`: incluye un registro exactamente a la
medianoche de hoy. Para `all`, ambos límites son `None`; no se aplica corte y se incluyen
también los registros de hoy. La agrupación usa `to_timestamp` en la zona de la sesión de
PostgreSQL, documentada como UTC en el contrato compartido; el SQL no fija zona cliente.

**C-M5 — confirmación necesaria antes de habilitar**, propietaria C con verificación D. Desde
el 2026-10-13 la spec (FR-033, edge cases y diferencias) describe este comportamiento real y ya
no afirma que se excluyan todos los registros de hoy. Falta que negocio confirme por escrito si
la regla actual es la deseada; si requiere cambiar el cálculo, lo hace APIAdmin. Este contrato
documenta lo observado y no elige una nueva regla de negocio.

### P7 y zona del bucket

Aunque los límites se calculan según la zona del cliente, la clave del servidor es
`admin:analytics:registration-age:{period}`, sin zona. Un resultado puede reutilizarse entre
administradores con zonas distintas. P7 requiere distinguir la zona efectiva en la caché y
cerrar por escrito si los buckets serán locales o UTC. La spec permite UTC con explicación
comprensible; no exige que el frontend convierta o recalcule buckets. La decisión y su
evidencia se registran antes de habilitar M5.

Evidencia: service `analytics_service.py:107` a `:118`, `core/timezone.py:45` a `:65`, repository
`analytics_repository.py:168` a `:187`, router `analytics_router.py:131`, DTO
`analytics_dto.py:69` y `:101`. TTL: 900 s.

## Errores y estados

| Caso | Consumo y resultado |
|---|---|
| 200 válido con 0 | Valor, no error ni ausencia de datos |
| 200 con `avg_minutes: null` en M3 habilitada | Sin datos para el rango, no 0 |
| 200 con serie válida vacía | Vacío, no error |
| 200 inválido o metadata distinta de la solicitud | Error del bloque: "No se pudo interpretar la respuesta"; Reintentar; no publicar éxito ni timestamp nuevo |
| Fallo de conexión | Aviso y Reintentar; último éxito de la misma key puede quedar desactualizado; sin ese éxito, solo error; no cerrar sesión |
| 401 protegido / expiración | Manejo único de 001: invalidar sesión, limpiar todos los resultados, volver al login y avisar; descartar respuestas tardías |
| 403 | Manejo de 001; informar falta de permiso, sin declarar un valor 0 |
| 422 | Normalizar `detail: string` o lista de objetos con `loc`/`msg`; identificar campo si existe y usar texto propio en español; `detail` ausente u otra forma produce error general |
| 5xx | Error del bloque y Reintentar; los otros bloques continúan; no presentar el último éxito como un nuevo éxito |
| P2/P7/C-M5 pendientes | No disponible por contrato; no consulta, gráfico, valor, timestamp de éxito ni control operable |
| Solicitud abortada u obsoleta | No cambia resultado, error ni timestamp de la selección vigente |

No se expone al usuario texto crudo del servidor, nombres de módulos, SQL, endpoints ni
detalles de caché. Los mensajes no dependen del color y se anuncian de forma accesible. Un
fallo de contrato no implica pérdida de conexión; el fallback desactualizado de FR-040 está
reservado a fallos de red de la misma selección.

## Disponibilidad y evidencia de cierre

El registro de diseño de `src/analytics/availability.ts` parte de M1/M2/M4 habilitadas y
M3/M5 deshabilitadas. P1 condiciona las comprobaciones reales desde navegador; no convierte
automáticamente esos tres bloques en métricas bloqueadas por fórmula.

Antes de cambiar un gate de M3/M5, se requiere un registro identificable con:

- `backendRevision`: commit o referencia precisa del backend desplegado y probado.
- `contractRevision`: revisión identificable del contrato que documenta la corrección y, para
  M5, cierre de C-M5 y decisión de zona del bucket.
- `evidence`: referencias a datos, casos, respuestas y validación de C/D; nunca credenciales,
  tokens ni secretos.
- `decision`: métrica, decisión explícita de habilitación, responsable y fecha.

No se asigna una versión futura ficticia. Ni una versión nominal del OpenAPI, ni un payload
con la misma forma, ni una prueba con mocks basta para cambiar `enabled: false`. APIAdmin
es dueño del cálculo; FrontAdmin habilita mediante un cambio deliberado posterior al cierre.

| Dependencia | Propietario / verificación | Criterio verificable de cierre |
|---|---|---|
| P1 | C — APIAdmin / D — QA | FastApi configura orígenes por entorno; preflight real del origen frontend permite GET y `Authorization`, `Content-Type`, `X-Client-Timezone`; consulta autenticada funciona en navegador. Origen de producción explícito cuando exista. No certificarlo usando Api |
| P2 | C — APIAdmin / D — QA | SQL/API real, con conjunto de la spec, devuelve 75 y no 83,3/71,4/62,5, tanto en miss como hit; verificar suma de apps, deduplicación, igual peso, edades inclusivas, ausencia de edad/días, días ausentes, null y cero; contrato y revisión registrados |
| P7 | C — APIAdmin / D — QA | Dos zonas, mismo período y datos de límites con resultados distintos, reciben sus propios resultados con caché caliente; repetir invirtiendo el orden. Clave distingue zona efectiva; zona de agrupación y límites declarados; C-M5 cerrada; revisión/evidencia registradas |
| C-M5 | C — producto/APIAdmin / D — QA | Aclarar all/hoy y límite de medianoche; alinear requisitos/contrato y verificar casos de antes, exactamente en y después del corte; no habilitar hasta resolver |
| P9 | C — APIAdmin / D — QA | Mejora del schema de M2 y errores; no bloquea esta entrega mientras el consumidor valide las formas observadas |
| Q6 | A — Android / C y D | Confirmar evento que produce `activity/{fecha}` antes de afirmar significado más específico; no bloquea M2 con la ayuda provisional |

Los tests actuales de APIAdmin que usan `mock_repo` no prueban el SQL de P2 ni el aislamiento
Redis de P7. Las comprobaciones futuras de esos cierres deben usar el backend de referencia
y datos controlados reales. Este documento no registra ninguna de ellas como ejecutada.
