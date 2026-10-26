# Contrato consumidor: demografía y dispositivos

**Revisión local 26/10/2026: P10 cerrado, DD3 habilitada; P5/DD4 pendientes.** La matriz real de colisiones pasó con dos clientes, caché fría/caliente, filtro vacío y denominador global. Redis usa `country:v2:all` y `country:v2:filter:<SHA256 del texto exacto>`, sin lower(). `contractRevision=P3-tareas-P10-20261026`; backendRevision por hashes, fecha y responsable en [evidencia](../../../docs/verificacion-tareas-pais.md). Esta actualización prevalece sobre las notas de auditoría previas. Firebase original sigue pendiente de acceso.

**Feature**: `004-analiticas-demografia`. **Fecha de revisión**: 2026-10-14. **Estado**: alcance disponible implementado y verificado con mocks; evidencia real pendiente (auditoría 2026-10-25 al final).

Fija el consumo de DD1–DD4, las condiciones de habilitación y la evidencia requerida. No modifica APIAdmin, ETL, spec ni contrato compartido.

## Fuentes y autoridad

- Spec `../spec.md` (FR-001 a FR-039, decisiones). Contrato compartido `../../../docs/contrato-apiadmin.md` (§5 A9/A11/A13/A14, §9.1–§9.3, §10–§15).
- Código de referencia (`APIAdmin/FastApi/service/app/`): `routers/analytics_router.py`, `dto/analytics_dto.py` (`LabelsValuesResponse`),
  `services/analytics_service.py`, `repositories/analytics_repository.py`, `cache/analytics_cache.py`, `config.py`, `main.py`; ETL:
  `ETL_Admin/Analitycs/service/app/etl/{transformers,etl_firestore_to_postgres}.py` y `tablaGeneralAdmin.sql`. `APIAdmin/Api` no es referencia.
- Ante discrepancia entre código y contrato prevalece el código observado, y se registra. Ninguna afirmación de integración se da por resuelta sin evidencia.

## Reglas comunes

- `GET` protegidos bajo `/api/admin/analytics`, mediante `requestProtected` de 001 (Bearer, `X-Client-Timezone` —sin efecto en estos endpoints—,
  `expectedGeneration`). `Admin` y `SUPERADMIN` por igual.
- La respuesta se recibe como `unknown`; el adapter valida solo los campos de su bloque. Un campo adicional no cambia el significado.
- Un bloque `disabled` no emite solicitud. Habilitar es un commit con evidencia (ver "Condiciones de habilitación").
- Errores: 401 y vencimiento → 001. 403 → "No tenés permiso para esta acción" en el bloque. 422 (`detail` texto o lista) y otros 4xx → `client`. Red y 5xx →
  `network`/`server` (con dato previo de la misma key). Forma inesperada → `invalidResponse`.
- Población: **usuarios sincronizados** (filas de `dim_users`). Puede excluir registros que no validan en el ETL (P11); no se describe como el total de origen.
- Alcance temporal: estado de los datos tras la última sincronización (cada 12 h); sin parámetro de período. TTL de caché del servidor: 900 s (no se muestra).

## Endpoints

### DD1 — `GET /api/admin/analytics/age/average` (A11)

| Aspecto | Contrato |
|---|---|
| Parámetros | ninguno |
| Respuesta (observada, sin `response_model`) | `{ "avg_age": number \| string \| null }` — número en cache miss, texto (`"18.0000000000000000"`) en cache hit |
| Cálculo | `AVG(age) FROM dim_users WHERE age IS NOT NULL`; `age` es la edad declarada y sincronizada (no se calcula desde una fecha) |
| Unidad / población | años / usuarios sincronizados con edad informada (sin edad: fuera del numerador y del denominador) |
| `null` | sin usuarios o ninguno con edad (no se distinguen) → "Sin datos para calcular la edad promedio" |
| Adaptación | `null` → sin datos; número finito en [0, 120] o texto `/^\d+(\.\d+)?$/` con número en [0, 120] → valor; cualquier otro → `invalidResponse` |
| Visualización | indicador con 1 decimal ("24,0 años"); sin distribución, histograma ni filtro |

### DD2 — `GET /api/admin/analytics/gender` (A13)

| Aspecto | Contrato |
|---|---|
| Parámetros | ninguno |
| Respuesta (`LabelsValuesResponse`) | `{ labels: string[], values: number[], percentages: number[] }` ([real] `{"labels":["sin dato","Mujer"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`) |
| Cálculo | `CASE gender IN ('Hombre','Mujer','No binario') THEN gender ELSE 'sin dato'` (coincidencia exacta); `ROUND(count*100/COUNT(*) FROM dim_users, 2)`; solo categorías con ≥ 1 usuario; orden `count` desc sin desempate |
| Denominador | **todos los usuarios sincronizados**, incluidos `sin dato`; no se cambia desde el panel |
| Redondeo | 2 decimales documentado (A13) → regla `twoDecimals` |
| `sin dato` | mezcla ausentes y valores no reconocidos → "No informado u otra respuesta"; separarlos es un cambio de contrato (E5) |
| Vacío | `labels: []` → "Todavía no hay usuarios sincronizados" |
| Visualización | barras (largo por cantidad) con cantidad y % visibles + tabla |

### DD3 — `GET /api/admin/analytics/country` (A14) — **bloqueada por P10**

| Aspecto | Contrato |
|---|---|
| Parámetros | `country` opcional: igualdad **exacta** (distingue mayúsculas, acentos y espacios); sin región |
| Respuesta | global: `{ labels, values, percentages }` ([real] `{"labels":["sin dato","Argentina"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`); con `?country=Argentina`: `{"labels":["Argentina"],"values":[1.0],"percentages":[20.0]}`; sin coincidencias: `{"labels":[],"values":[],"percentages":[]}` (200) |
| Cálculo | `COUNT(*) GROUP BY country` con `WHERE country = :country` si hay filtro; `NULL` → `sin dato`; texto libre sin normalizar |
| Denominador | **siempre el total global** de `dim_users` (subconsulta sin el filtro, verificada en SQL; sin ejecución real) |
| Redondeo | `ROUND(…, 2)` en el código; **no documentado** como regla contractual para A14 (E6) → regla `unconfirmed` |
| "No informado" | aparece en la distribución global; **no es filtrable** (`country=sin dato` compara con ese texto y no devuelve a los usuarios sin país) → no es opción del selector; se explica en la interfaz |
| Filtrado | 0 o 1 fila; el selector sale de la distribución global; no hay texto libre |
| Visualización | global: barras + tabla; país: tarjeta "cantidad de usuarios — % del total de usuarios de la app" |

**Riesgo P10 (caché de `/country`)**: la clave es `country:{país en minúsculas}` y `country:global` para la consulta sin filtro, incluido `?country=` vacío.
Colisionan países que difieren por mayúsculas, un país llamado "global" y `?country=` vacío (que filtra por `''` en SQL pero escribe la clave global).
Cualquier cliente de la API puede provocarlo; la respuesta cruzada puede tener forma válida (p. ej., lista vacía bajo la clave global). Validar la etiqueta
devuelta es una **defensa adicional, no una garantía**. **Parte afectada: toda consulta a `/country`** (global y filtrada) → DD3 bloqueada hasta corregir y verificar.

### DD4 — marca de dispositivo (A9) — **bloqueada por P5; sin endpoint de consumo definido**

| Aspecto | Contrato |
|---|---|
| Endpoint actual | `GET /api/admin/analytics/devices` devuelve `{ labels, values, percentages: null }` con `dim_users.device` = `model` o, si falta, `platform`; **no hay marca** |
| Decisión | **no se consume**, no se infiere marca, no se muestra modelo o plataforma como bloque adicional ni como marca (RP-03) |
| Contrato mínimo para habilitar | campo explícito de marca en origen, ETL, modelo y API; endpoint y respuesta documentados; conteo de **usuarios** (no dispositivos) con la regla para varios dispositivos; marca ausente documentada ("No informado"); porcentajes solo si el contrato los entrega (RP-02) |

## Validación de distribuciones (DD2, DD3)

Ver `../data-model.md` §3. Resumen: `labels` textos; `values`/`percentages` de igual longitud; conteos enteros seguros ≥ 0; porcentajes finitos en [0, 100]; sin
coerción de texto; coherencia ±0,01 (propuesta DP-4) como defensa adicional; un incumplimiento invalida todo el bloque.

## Condiciones de habilitación por métrica

El cambio de `availability` debe adjuntar: gates cerrados con enlace, revisión de contrato fechada, ejecución de la prueba real descrita y su resultado.

| Métrica | Condiciones | Evidencia necesaria |
|---|---|---|
| DD1 | P1 verificado para el navegador; contrato §9.1 alineado (hecho el 2026-10-14) | Prueba real con respuesta en cache miss (número) y cache hit (texto), `null` con tabla sin edades, y rechazo de un valor fuera de rango simulado |
| DD2 | P1 verificado; A13 con redondeo documentado (hecho) | Prueba real con el conjunto de referencia (Hombre 4, Mujer 3, No binario 1, sin dato 2): cantidades, % y denominador; `labels: []` con base vacía |
| DD3 | **P10 aplicada y verificada**; contrato §13 actualizado con revisión fechada; P1 | Matriz de colisión (abajo) superada con caché fría y caliente y consultas intercaladas de otros clientes; % global con país seleccionado (Chile = 20 % en la referencia); país sin usuarios |
| DD4 | **P5 cerrada** (contrato mínimo arriba) | Contrato y respuesta documentados; prueba real con datos cargados desde el origen; marca ausente = "No informado" |

**Matriz de colisión de `/country` (verificación pendiente del backend; no cuenta con mocks)**: (1) "Argentina" y "argentina" como valores distintos; (2) un país "Global"
y "global"; (3) `?country=` vacío; (4) consulta global tras cada filtrada y viceversa dentro del TTL; (5) dos clientes intercalados. Resultado esperado: cada respuesta
corresponde exactamente a su consulta. Hasta que P10 esté aplicada y la matriz verificada, DD3 permanece `disabled`.

**Qué no habilita**: valor numérico presente, respuesta con forma válida, validación de etiqueta o de coherencia, una prueba con datos simulados, una variable de
entorno, una versión de API, o cambios locales sin ejecución ni revisión.

## Mensajes (sin detalles internos)

- DD3 bloqueada: "No disponible por ahora: la distribución por país está en revisión".
- DD4 bloqueada: "No disponible por ahora: la marca de los dispositivos todavía no se incluye en las estadísticas".
- Sin nombres de campo, endpoint, ETL, caché ni códigos; sin "0", "Sin datos" ni "Reintentar" en bloques bloqueados.

## Diferencias detectadas entre contrato y código

| Diferencia | Tratamiento |
|---|---|
| `/age/average` sin `response_model`; tipo variable | El adapter valida; P9 no bloquea |
| §9.1 trataba lo inválido como "Sin datos" | Alineado el 2026-10-14: inválido = error |
| A14 no documentaba el redondeo | Regla `unconfirmed` hasta E6 |
| Clave de caché de `/country` | P10: bloquea DD3 |
| ETL descarta al usuario completo por edad inválida | P11: población = usuarios sincronizados; no bloquea |
| `/devices` = modelo o plataforma | P5: DD4 no disponible |
| CORS no configurado en FastApi | P1: condiciona la integración en navegador |

## Auditoría de implementación (2026-10-25)

DD1/DD2 tienen implementación y evidencia **simulada**; la integración real y P1 siguen pendientes.
`reviewRef` identifica el contrato consumidor revisado, no prueba una ejecución real. DD3/DD4 permanecen
bloqueadas con cero consumo; no hay evidencia externa nueva que cierre P10 o P5.

| Id | Responsable | Estado / evidencia disponible |
|---|---|---|
| P1 | APIAdmin / QA | Sin preflight ni navegador contra instancia real; no cerrado |
| P5 | App/Firebase, ETL, APIAdmin | Sin contrato de marca; modelo/platform no lo sustituye |
| P10 | APIAdmin / QA | La fuente local aún usa country.lower() y clave global; falta matriz real y revisión |
| P11 | ETL / QA | Persisten rango en UserRecord y descarte de validación; no hay prueba de corrección |
| E5 | App / APIAdmin | Sin vocabulario cerrado nuevo; se conserva el rótulo inclusivo |
| E6 | APIAdmin | Sin revisión nueva de A14; porcentaje de país permanece unconfirmed |
| P9 | APIAdmin | Edad sin response_model; adaptación validada por cliente |

Las pruebas `integration-real` de edad, género y dispositivos están preparadas y omitidas sin configuración
explícita. Ni estas pruebas sin ejecutar, ni los tests de slots con recursos sintéticos, habilitan métricas.
DP-1 a DP-7 conservan su estado de propuesta; aislamiento y evidencia por escenario en `../quickstart.md`.
La revisión manual de layout y lector sigue pendiente (T076). No se modificó la spec ni el contrato compartido.
