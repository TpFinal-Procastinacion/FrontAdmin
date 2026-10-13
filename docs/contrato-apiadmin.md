# Contrato FrontAdmin ↔ APIAdmin (v1)

> **Estado:** borrador verificado contra el código y la API en ejecución, actualizado con
> decisiones cerradas D1–D6 el 2026-10-13.
> Área C. Basado en la constitution de FrontAdmin v0.1.0 (borrador).
> **No** implica acuerdo escrito del equipo completo: los cambios de contrato propuestos (§13)
> requieren implementación y validación entre áreas antes de `/speckit-specify` final.

## 0. Fuentes verificadas

| Fuente | Ruta |
|---|---|
| OpenAPI exportado de la API en ejecución (`GET /openapi.json`, v1.0.0, 20 rutas) | `FrontAdmin/docs/openapi-apiadmin.json` |
| Routers | `APIAdmin/FastApi/service/app/routers/{auth,analytics,admin}_router.py` |
| DTOs | `APIAdmin/FastApi/service/app/dto/analytics_dto.py` |
| Servicio (caché, forma de respuesta) | `APIAdmin/FastApi/service/app/services/analytics_service.py` |
| SQL | `APIAdmin/FastApi/service/app/repositories/analytics_repository.py` |
| Seguridad / zona horaria | `APIAdmin/FastApi/service/app/core/{security,timezone}.py` |
| Esquema de la BD | `Analitycs/tablaGeneralAdmin.sql` |
| ETL (unidades y valores de origen) | `Analitycs/service/app/etl/transformers.py` |
| Requisitos | `Analitycs/Analyticas del admin.txt` |

Los ejemplos marcados como **[real]** salieron de llamadas a la API local (con datos de prueba
cargados por el ETL: 5 usuarios). Los marcados como **[esquema]** se deducen del código.

> El OpenAPI exportado **no alcanza por sí solo**: `/users/active`, `/tasks/by-status`,
> `/age/average`, `PATCH /me/password` y `DELETE /{username}` no declaran `response_model`, y
> `ErrorResponse` declara `detail: str` aunque los 422 devuelven una lista. Este documento es la
> referencia para esos casos.

---

## 1. Convenciones generales

- **Base URL:** configurable por entorno (`localhost:8000` solo en desarrollo).
- **Auth:** todas las rutas `/api/admin/analytics/*` y `/api/admin/admins/*` exigen
  `Authorization: Bearer <access_token>`.
- **Números:** en `labels/values`, los `values` siempre llegan como **float** aunque sean
  conteos (`4.0`). El front los formatea como enteros cuando el dato es un conteo.
- **Etiqueta `"sin dato"`:** el backend reemplaza con `"sin dato"` toda etiqueta `NULL`
  (`to_labels_values`). En la UI se muestra **"No informado"**. Es solo un cambio de presentación:
  no cambia el valor.
- **Caché:** Redis con TTL; los datos además dependen del ETL, que corre **cada 12 horas**.
  Ver §11.

---

## 2. Autenticación

### `POST /api/admin/auth/login`
Body: `{ "username": str, "password": str, "timezone": str(IANA) }`, los tres requeridos.

| Caso | Status | Body [real] |
|---|---|---|
| OK | 200 | `{"access_token":"<opaco>","token_type":"bearer","expires_at":1791514800000}` |
| Credenciales inválidas | 401 | `{"detail":"Usuario o contraseña incorrectos"}` |
| Zona no IANA (`America/Buenos_Aires`) | 422 | `{"detail":[{"type":"value_error","loc":["body","timezone"],"msg":"Value error, timezone 'America/Buenos_Aires' no es un nombre IANA válido",...}]}` |
| Faltan campos | 422 | `detail` = lista con un ítem por campo (`loc: ["body","password"]`, etc.) |

- `expires_at` está en **epoch milisegundos**. Es la próxima medianoche local en la `timezone`
  enviada. El front no fija otro tiempo de sesión.
- El token tiene el formato `<payload_b64>.<firma_hex>` (HMAC). Para el front es **opaco**: no se
  decodifica ni se asume que sea un JWT.
- **Validación de credenciales (objetivo aprobado):**
  - `production`: exclusivamente contra `admin_users` (bcrypt + `is_active=true`).
  - `development`/`qa`: se puede mantener fallback al admin fijo del `.env` para pruebas.
  Ver diferencia actual en §15.
- `POST /api/admin/auth/test-login` existe solo para Swagger. **El front no lo usa.**

### Zonas horarias admitidas
Se aceptan exactamente los nombres de `zoneinfo.available_timezones()` del servidor. Los alias
"legacy" (`America/Buenos_Aires`) **se rechazan** con 422. Regla del front: tomar
`Intl.DateTimeFormat().resolvedOptions().timeZone` y aplicar un mapeo mínimo y documentado de
alias conocidos a su nombre canónico (ej. `America/Buenos_Aires` →
`America/Argentina/Buenos_Aires`). Si aun así el login responde 422 en `timezone`, se muestra un
error específico. Nunca se cae en silencio a otra zona.

---

## 3. Perfil y rol

### 3.1 `GET /api/admin/admins/me` → `AdminResponse`
```json
{ "admin_id": 1, "username": "superadmin", "email": "a@b.com", "rol": "SUPERADMIN",
  "is_active": true, "created_by": null, "created_at": 1790000000000 }
```
- **Campo del rol: `rol`** (string). Valores exactos: **`"SUPERADMIN"`** o **`"Admin"`**
  (respaldados por un `CHECK` en `admin_users`). Se compara con mayúsculas exactas.
- `created_at` está en epoch ms.
- El rol se obtiene **solo** de este endpoint. Nunca se decodifica el token, que solo contiene
  `username` y `exp`.

### 3.2 Admin fijo del `.env` (solo desarrollo/pruebas)
Si el login se hizo con el admin de entorno (no existe en `admin_users`):
- `GET /me` → **404** `{"detail":"Esta cuenta no esta en la base de datos (admin fijo del .env)"}` [real]
- `PATCH /me` y `PATCH /me/password` → **400** con un `detail` similar.
- `GET /admins` → **403** (no es SUPERADMIN).

Regla aprobada D5: este acceso **no debe existir en producción**. Solo puede mantenerse en
`development`/`qa` para testing manual y Swagger.

### 3.3 `PATCH /api/admin/admins/me`
Body: `{ "email": str|null }` (máx. 255) → `AdminResponse`.
Errores: 422 si el body viene vacío (`detail` **string**: "No se envio ningun campo para
actualizar"), 409 si el email está repetido, 400 para el admin de entorno.

### 3.4 `PATCH /api/admin/admins/me/password`
Body: `{ "current_password": str(1..128), "new_password": str(8..128) }` → `{"updated":"<username>"}`.

| Caso | Status | `detail` |
|---|---|---|
| Contraseña actual incorrecta | **403** | `"La contrasena actual es incorrecta"` |
| Nueva igual a la actual | 422 | string |
| `new_password` < 8 caracteres | 422 | lista (validación de Pydantic) |
| Admin de entorno | 400 | string |

> ⚠️ Aquí un **403 no significa "falta de permiso"**: el front lo muestra como error del campo
> "contraseña actual". Es la única excepción a la regla general del 403 (§10).

---

## 4. Gestión de administradores (solo SUPERADMIN; la API lo hace cumplir)

| Método y ruta | Body | Respuesta OK | Errores |
|---|---|---|---|
| `POST /api/admin/admins` | `{username(3..100), email?(≤255), password(8..128)}` | 201 `AdminResponse` (rol `"Admin"`) | 403 no es SUPERADMIN; 409 username/email repetido; 422 validación (`me`/`ME` fallan antes por `min_length=3` → `string_too_short` [real]; la regla "reservado" solo aplicaría a `" me "` con espacios) |
| `GET /api/admin/admins` | — | 200 `AdminResponse[]` (incluye al SUPERADMIN) | 403 `"Solo el SUPERADMIN puede listar admins"` [real] |
| `GET /api/admin/admins/{username}` | — | 200 `AdminResponse` | 403; 404 `"Admin no encontrado"` |
| `PATCH /api/admin/admins/{username}` | `{email?, password?(8..128), is_active?}` | 200 `AdminResponse` | 403 (no SUPERADMIN, o el objetivo es el SUPERADMIN); 404; 409; 422 body vacío |
| `DELETE /api/admin/admins/{username}` | — | 200 `{"deleted":"<username>"}` | 403; 404 |

- Las operaciones sobre el **SUPERADMIN** (objetivo) devuelven 403 `"El SUPERADMIN no se puede
  editar ni eliminar desde la API"`. En la tabla, el front no ofrece esas acciones para la fila con
  `rol === "SUPERADMIN"`, pero el control real lo hace el backend.
- La UI no tiene un campo de rol al crear: la API siempre crea `"Admin"`.
- Eliminar pide confirmación explícita en la UI.

---

## 5. Tabla de contrato por analítica

Todas son `GET`, requieren Bearer y viven bajo `/api/admin/analytics`.

| # | Requisito (txt) | Endpoint y parámetros | Respuesta [real] | Unidad | Definición del cálculo (SQL) | Visualización | Pendientes |
|---|---|---|---|---|---|---|---|
| A1 | Usuarios registrados | `/users/total` | `{"total_users":5}` | usuarios | `COUNT(*) FROM dim_users` (sin admins) | Tarjeta numérica | — |
| A2 | Usuarios activos día/semana/mes/total (filtro) | `/users/active?period=day\|week\|month\|total&period_key=…` | `{"period":"week","period_key":"2026-40","active_users":1}`; `total` → `{"active_users":1}` (sin `period`/`period_key`) | usuarios | `COUNT(DISTINCT user_id)` en `fact_user_activity` con fecha que coincide con `period_key` (§6). `total` = usuarios con al menos 1 día de actividad en toda la historia | Tarjeta + selector de período y clave | Forma distinta para `total` (el adapter la normaliza); "activo" = existe documento `activity/{fecha}` en Firestore |
| A3 | Promedio tiempo en pantalla por rango de edad (10-15 / 16-20) | `/screen-time/age-range?min_age&max_age` (int ≥0, min ≤ max, ambos inclusivos) | `{"age_range":"0-120","avg_minutes":45.0}`; sin datos → `{"age_range":"10-15","avg_minutes":null}` | **minutos** | **Objetivo D1:** por cada usuario y día del rango consultado: `total_diario_usuario = SUM(minutes_used)` (sumando apps); luego `AVG(total_diario_usuario)` sobre los días con datos. Un día sin registros no se fuerza a cero. | Tarjeta por rango; barras comparativas si se consultan varios rangos (una llamada por rango) | **Actual a corregir:** hoy calcula `AVG(minutes_used)` por registro app-día. También falta explicitar/permitir período consultado (ver §6 y §15) |
| A4 | Promedio de competencias por usuario | `/challenges/summary` → `avg_challenges_per_user` | `{"total_challenges":0,"avg_challenges_per_user":null,"avg_completed_challenges_per_user":null}` | competencias/usuario | **Objetivo D2+D3:** numerador = cantidad de competencias de la población; denominador = todos los usuarios incluidos en la población (incluye ceros). Si población=0 → `null` (*sin datos*). | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas; además falta modelo para competencias en Firestore/ETL (§8 y §15) |
| A5 | Cantidad de competencias totales | idem → `total_challenges` | `0` | competencias | **Objetivo D3:** una competencia = instancia de desafío asociada a un grupo (`group_id + challenge_id`), no una fila por participante. | Tarjeta | **Actual a corregir:** hoy `COUNT(*) fact_challenges` cuenta registros por usuario-participante, no competencias únicas |
| A6 | Top 5 apps por promedio de tiempo en pantalla | `/apps/top5` | `{"labels":["Instagram"],"values":[45.0],"percentages":null}` | **minutos** (promedio por registro usuario-día) | `AVG(minutes_used)` por `package_name`, orden desc y desempate por `app_label` asc, `LIMIT 5`. La etiqueta es `app_label` (`NULL` → "sin dato") | Barras horizontales, eje "min promedio por día de uso" | Apps sin `app_label` aparecen como "No informado"; puede haber menos de 5 |
| A7 | Promedio de tareas por usuario | `/tasks/summary?status=all\|completed\|not-completed` → `avg_tasks_per_user` | `{"avg_tasks_per_user":1.0,"avg_completed_tasks_per_user":0.0,"status_filter":"all"}` | tareas/usuario | **Objetivo D2:** numerador según filtro; denominador = todos los usuarios de la población consultada (incluye usuarios con 0 tareas). Si población=0 → `null` (*sin datos*). | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas en `fact_tasks` |
| A8 | Promedio de tareas realizadas (filtro completadas / no completadas) | idem → `avg_completed_tasks_per_user` | `status=not-completed` → `{"avg_completed_tasks_per_user":1.0,…}` | tareas/usuario | `status=all` o `completed`: cuenta `status='completed'`. `not-completed`: cuenta `status!='completed'` | Tarjeta con selector Completadas / No completadas | ⚠️ Con `not-completed`, el campo `avg_completed_tasks_per_user` **contiene el promedio de NO completadas**: el adapter lo interpreta según `status_filter` (§7). `status=completed` y `all` devuelven lo mismo |
| A8b | (complemento) Tareas por estado | `/tasks/by-status?status=all\|completed\|not-completed` | `{"status_filter":"all","items":[{"status":"pending","count":1}]}` | tareas | `COUNT(*) GROUP BY status` | Barras por estado (con conteo) | Los valores de `status` son libres (§7) |
| A9 | Usuarios por dispositivo | `/devices` | `{"labels":["sin dato","Samsung Galaxy S25"],"values":[4.0,1.0],"percentages":null}` | usuarios | **Objetivo D4:** distribución por **marca** (Samsung, Motorola, Huawei, etc.); modelo puede quedar adicional. Ausente → "No informado". | Barras con cantidad (y % opcional calculado en front) | **Actual a corregir:** hoy solo hay `device` (modelo/plataforma). Falta campo de marca en origen y ETL (§15) |
| A10 | Usuarios por tiempo desde el registro (barras, filtro de rango) | `/registration-period?period=last_week\|last_month\|last_3_months\|last_year\|all` + header `X-Client-Timezone` | `{"period":"last_year","labels":["2026-09"],"values":[3.0],"percentages":null}` | usuarios por **mes de registro** (`YYYY-MM`) | `COUNT(*)` por `to_char(registered_at,'YYYY-MM')` con rango `[hoy 00:00 local − N días, hoy 00:00 local]`. N = 7/30/90/365. Excluye `registered_at` NULL | Barras por período (mes) | Bucket mensual en **UTC** y caché sin zona horaria (§6.3). Excluye a los registrados **hoy**. Son cohortes por mes, no "antigüedad" |
| A11 | Promedio de edad | `/age/average` | `{"avg_age":18.0}` (1.ª llamada) / `{"avg_age":"18.0000000000000000"}` (desde caché) | años | `AVG(age)` excluyendo NULL | Tarjeta, 1 decimal | El tipo varía; el adapter lo normaliza (§9.1) |
| A12 | Promedio de desafíos/competencias completadas por usuario | `/challenges/summary` → `avg_completed_challenges_per_user` | `null` | competencias completadas/usuario | **Objetivo D2+D3:** numerador = competencias completadas por la población; denominador = todos los usuarios incluidos (incluye ceros). Si población=0 → `null`. | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas y no existe base confiable en Firestore/ETL |
| A13 | % por género | `/gender` | `{"labels":["sin dato","Mujer"],"values":[4.0,1.0],"percentages":[80.0,20.0]}` | usuarios y % | 3 categorías fijas `Hombre`/`Mujer`/`No binario`; **todo otro valor o NULL → "sin dato"**. % = `count/COUNT(dim_users)*100`, redondeado a 2 decimales | Barras con cantidad y % | "sin dato" mezcla ausentes con valores no reconocidos (§9.2) |
| A14 | % por país (con país seleccionado: cantidad y % global) | `/country?country=<exacto>` (opcional) | Global `{"labels":["sin dato","Argentina"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`; `?country=Argentina` → `{"labels":["Argentina"],"values":[1.0],"percentages":[20.0]}` | usuarios y % | `COUNT GROUP BY country`. % siempre sobre el **total global** de `dim_users` (también con filtro) | Barras con cantidad y %; con filtro: tarjeta con cantidad y "% del total" | D6 aprobado: **sin filtro por región en v1**. Región queda pospuesta (§12, §13) |

---

## 6. `period_key` y zona horaria

### 6.1 Formatos exactos (verificados en SQL)
| `period` | Formato de `period_key` | Ejemplo | Comparación SQL |
|---|---|---|---|
| `day` | `YYYY-MM-DD` | `2026-10-01` | igualdad exacta contra `activity_date` |
| `week` | `IYYY-IW`, **semana ISO** (lunes a domingo, 2 dígitos con cero a la izquierda) | `2026-40`, `2026-05` | `to_char(activity_date,'IYYY-IW')` |
| `month` | `YYYY-MM` | `2026-10` | primeros 7 caracteres de `activity_date` |
| `total` | no se envía | — | — |

- La API **no valida el formato**: una clave mal formada devuelve `active_users: 0` con 200, sin
  error. El front genera las claves solo desde selectores (fecha, semana ISO, mes); nunca desde
  texto libre.
- Falta de `period_key` con `period≠total` → 422; `period` inválido → 422 (verificado).
- En la semana ISO, el año ISO puede diferir del calendario: el 2027-01-01 cae en la semana `2026-53`.
  El front calcula la semana ISO con un algoritmo ISO 8601 y no con `getFullYear()`.

### 6.2 Efecto de la zona horaria en usuarios activos
`activity_date` es la fecha que **la app Android** usó como ID del documento
`activity/{YYYY-MM-DD}` (fecha local del teléfono). La API **no aplica** ninguna zona horaria en
`/users/active`. El "día" corresponde a la fecha local del usuario de la app, no a la del admin.

### 6.3 Efecto de la zona horaria en registros
- `X-Client-Timezone` (IANA; si es inválido o falta, la API cae **sin avisar** en
  `DEFAULT_CLIENT_TIMEZONE` o UTC) define los cortes `since`/`until` a medianoche local.
- El agrupamiento mensual usa `to_timestamp(...)` en la zona de la sesión de Postgres, **UTC**
  (verificado). Un registro del 31/10 a las 22:00 en Argentina cuenta en `2026-11`.
- La clave de caché `admin:analytics:registration-age:{period}` **no incluye la zona**: dos admins
  en zonas distintas pueden recibir el resultado calculado para el otro. Ver §13.
- El front siempre envía `X-Client-Timezone` con la misma zona del login.

### 6.4 Período y días incluidos para D1 (screen time por rango de edad)

Definición aprobada:
- Unidad: minutos diarios por usuario.
- Paso 1: para cada `user_id` y `usage_date` dentro del período consultado, sumar todas las apps
  (`SUM(minutes_used)`) para obtener el total diario del usuario.
- Paso 2: promediar esos totales diarios.
- Inclusión de días: solo días con al menos un registro de uso para ese usuario en el período.
- Un día sin datos **no** se imputa automáticamente como 0.

Estado actual: el endpoint no recibe filtro de período y usa todo `fact_app_usage` disponible.
Para cerrar contrato completo debe acordarse el parámetro de período (reusar catálogo de
`/registration-period` o definir uno específico).

---

## 7. Estado de las tareas

- En el ETL, `status` se copia **tal cual** desde Firestore (`tasks/{id}.status`), sin lista
  cerrada. El esquema documenta `'pending' | 'completed' | ...`. En la BD actual solo existe
  `pending`.
- Definiciones de la API:
  - **Completada** ⇔ `status = 'completed'` (literal exacto).
  - **No completada** ⇔ `status != 'completed'`. Incluye `pending` y cualquier otro valor.
    **No** incluye `status NULL`: con SQL `!=`, NULL no cuenta en ninguno de los dos grupos.
- `/tasks/by-status` devuelve los valores crudos (`"pending"`). Mapeo de presentación:
  `completed`→"Completada", `pending`→"Pendiente"; **cualquier otro valor se muestra tal cual**
  (sin inventar equivalencias); `null`→"No informado".
- Lectura del adapter para `/tasks/summary`:
  - `status_filter="not-completed"` ⇒ `avg_completed_tasks_per_user` se presenta como
    "Promedio de tareas **no completadas** por usuario".
  - `"completed"` o `"all"` ⇒ "Promedio de tareas completadas por usuario".

---

## 8. "Competencias" vs grupos vs desafíos

- En la API, **"competencias" = desafíos** (`fact_challenges`). El summary del router dice
  "Resumen de competencias" y lee `fact_challenges`. Los **grupos** (`fact_user_groups`) **no
  tienen endpoint**.
- `fact_challenges` está **vacía siempre** hoy: `transform_challenge` descarta todos los
  documentos porque Firestore solo guarda la *definición* del desafío a nivel de grupo, sin
  progreso por usuario (ETL, nota PENDIENTE). Resultado: `total_challenges: 0` y promedios `null`.
- La UI muestra "Sin datos". No muestra "0 desafíos promedio" y agrega la nota "La app todavía no
  registra el progreso de desafíos por usuario". No se sustituye por datos de grupos.
Definición aprobada D3:
- **Competencia** = instancia de desafío asociada a un grupo (`group_id + challenge_id`).
- Participación/progreso/finalización de cada usuario = registros separados.

Verificación del modelo actual:
- Firestore hoy no expone el progreso individual en `groups/{id}/challenges/{id}`.
- ETL actual descarta desafíos (`transform_challenge` devuelve `None`).
- El modelo existente en `fact_challenges` es por usuario y no separa explícitamente
  "competencia" de "participación".

Conclusión: antes de implementar métricas de competencias hay que acordar contrato App+API+Firebase
para distinguir: entidad competencia, participante y finalización.

---

## 9. Adaptación y tratamiento de datos ausentes

### 9.1 Edad promedio (decisión v1: se adapta en el front, sin cambiar el backend)
El valor llega como número (`18.0`) en un *cache miss* y como string (`"18.0000000000000000"`)
en un *cache hit*. La causa es que `AVG` devuelve `Decimal` y la caché lo serializa con
`default=str`. Regla del adapter:
```
null | undefined          → "Sin datos"
number finito             → valor
string que matchea /^-?\d+(\.\d+)?$/ → Number(valor)
cualquier otro            → "Sin datos"   (nunca 0)
```
Se muestra con 1 decimal: "18,0 años".
**Nota:** el mismo `Decimal → string` puede afectar a los otros `AVG` que **no tienen
`response_model`** con float. Los que sí lo tienen (`avg_minutes`, `avg_*_per_user`) llegan
como número porque Pydantic los convierte. El adapter aplica la misma normalización a todo
campo numérico por seguridad.

### 9.2 Demografía
| Endpoint | Ausente (NULL) | Otros valores | Denominador del % |
|---|---|---|---|
| `/gender` | `"sin dato"` | Cualquier valor fuera de `Hombre`/`Mujer`/`No binario` (por ejemplo `"Rarito"` del txt u otros textos) **también cae en "sin dato"** | Total de `dim_users` (suman ~100) |
| `/country` | `"sin dato"` | Se muestran tal como vienen (texto libre de Firestore, sin normalizar) | Total global de `dim_users`, también con filtro |
| `/devices` | `"sin dato"` | Modelo tal como viene | No hay `percentages`. Si el front calcula el %, el denominador es la suma de `values`, que equivale al total de usuarios, y se indica "calculado sobre el total de usuarios" |

- **Etiquetas de UI:** `"sin dato"` → **"No informado"**. En género, la leyenda aclara
  "No informado u otra respuesta", porque la API mezcla ambos casos. Las categorías se muestran
  respetuosamente como "Hombre", "Mujer", "No binario". No se crea ninguna categoría nueva ni se
  usa el término del txt.
- Si se necesita separar "otra respuesta" de "no informado", es un cambio de contrato (§13).

### 9.3 Cero, null, vacío, carga y error
- `0` es un dato válido y se muestra "0".
- `null` en un promedio significa "Sin datos" (no hubo filas para promediar).
- `labels: []` significa estado vacío: "No hay datos para este filtro".
- Error de red o 5xx: tarjeta en estado de error con botón "Reintentar"; no se muestra un 0.
- Cada tarjeta o gráfico tiene su propio estado. Al cambiar un filtro se descarta la respuesta en
  vuelo de la selección anterior (con id de petición o `AbortController`).

---

## 10. Errores

| Status | Forma real de `detail` | Dónde aparece | Comportamiento del front |
|---|---|---|---|
| 401 | **string**: `"No autenticado o sesión expirada"` (sin token o token inválido/expirado) [real]; `"Usuario o contraseña incorrectos"` (login) [real] | Rutas protegidas, login | **Login:** "Usuario o contraseña incorrectos" en el formulario. **Rutas protegidas:** limpiar la sesión, volver al login y avisar "Tu sesión expiró" |
| 403 | **string**: p. ej. `"Solo el SUPERADMIN puede listar admins"` [real] | Gestión de admins; `/me/password` | "No tenés permiso para esta acción". **Excepción:** en `/me/password`, un 403 es "contraseña actual incorrecta" (§3.4) |
| 404 | string | `/me` (admin de entorno), `/{username}` | Mensaje contextual |
| 409 | string | Crear o editar admin | "El usuario o email ya existe" |
| 400 | string | `/me*` del admin de entorno | Mensaje del perfil no editable |
| 422 | **string o lista**. Validación de Pydantic: `[{type, loc, msg, input, ctx}]` [real]. Validaciones manuales: string | Filtros, formularios | El adapter normaliza `detail` a una lista de `{campo, mensaje}` usando `loc` (último elemento). Si es string, va como mensaje general. El `msg` en inglés se muestra con un texto propio en español por campo |
| 500 | `{"detail":"internal_error"}` | Cualquiera | "Error del servidor, reintentá" |

**Regla:** el front **nunca** asume que `detail` es string. Normaliza siempre:
`string | Array<{loc,msg}> | ausente`.

---

## 11. Frescura de los datos (último ETL)

- **v1, sin endpoint nuevo.** La UI muestra el texto fijo "Los datos se sincronizan desde la app
  cada 12 horas" y **"Última consulta: HH:MM"**, que es la hora local de la última respuesta
  exitosa del front, rotulada explícitamente como *consulta*. Nunca se presenta como hora del
  último ETL ni se deduce del cron o del TTL.
- La caché de Redis puede servir datos de hasta un TTL de antigüedad aunque la consulta sea
  reciente. El ETL la invalida al terminar.

---

## 12. Requisitos sin soporte en la API (no se omiten ni se simulan)

| Requisito del txt | Estado en la API | Tratamiento en v1 |
|---|---|---|
| Filtro por **región** en países | No existe (solo `country` exacto) | D6: fuera de v1. Se mantiene como requisito pospuesto (§13 P8), sin simularlo |
| Rangos de registro "custom" o "última semana" en buckets semanales | Solo 5 períodos fijos y bucket **mensual** | Selector con los 5 períodos; las barras son mensuales |
| Dispositivos por **marca** (Motorola, Samsung…) | Agrupa por modelo | D4: requiere nuevo campo de marca en origen+ETL+BD/API; mientras tanto mostrar "No informado" donde falte |
| Promedio de competencias "de todos los usuarios" | Denominador = usuarios con ≥1 desafío y además no hay datos de progreso | Debe corregirse a D2+D3 cuando exista contrato de progreso (§8, §15) |
| Tiempo de pantalla "de los usuarios" | Promedio por registro app-día | Debe corregirse a D1 (total diario por usuario, luego promedio) |
| Listado de grupos | Sin endpoint | Fuera de v1 |
| Fecha del último ETL | Sin endpoint | §11 |
| **Histogramas** | Ningún endpoint devuelve una distribución numérica con intervalos | **No se usan** en v1 |

---

## 13. Cambios de contrato y correcciones requeridas (NO aplicados aún)

| # | Propuesta | Motivo | Prioridad |
|---|---|---|---|
| P1 | **Agregar `CORSMiddleware`** en `APIAdmin/.../main.py`, con orígenes configurables por env, métodos y headers del front | **Verificado: el preflight hoy devuelve 405 sin headers CORS.** | **Bloqueante** |
| P2 | Corregir D1 en `/screen-time/age-range`: total diario por usuario y luego promedio; documentar período y días incluidos | Hoy promedia registros individuales por app | Alta |
| P3 | Corregir D2 para promedios de tareas/competencias: divisor = todos los usuarios de la población (incluye ceros); población vacía => `null` | Hoy divide solo por usuarios con filas | Alta |
| P4 | Implementar D3: modelar competencia (instancia grupal) separada de participación/progreso/finalización por usuario | Modelo actual no distingue claramente y ETL descarta desafíos | Alta |
| P5 | Implementar D4: distribución por **marca** con campo explícito de origen (sin inferencia heurística de modelo) | Hoy solo hay `device` (modelo/plataforma) | Alta |
| P6 | D5: deshabilitar fallback de admin fijo en `production`; mantener opcional en `development/qa` | Hoy el fallback funciona en cualquier entorno, incluso si falla la BD | Alta |
| P7 | Incluir zona horaria en clave de caché de `/registration-period` y revisar bucket en zona cliente | Evitar resultados cruzados entre zonas | Media |
| P8 | D6: región fuera de v1 (requisito pospuesto), mantener país + porcentaje global | Decisión de alcance | Media |
| P9 | Completar OpenAPI con `response_model` faltantes y tipado de errores/edad | Contrato más auditable para frontend | Baja |

### 13.1 CORS — contenido exacto propuesto (sin aplicar todavía)

Variables de entorno sugeridas:
- `CORS_ALLOW_ORIGINS` (CSV): p. ej. `http://localhost:5173,http://127.0.0.1:5173`
- Producción: valor explícito cuando exista dominio real (no usar comodines por defecto).

Snippet propuesto para `APIAdmin/FastApi/service/app/main.py`:

```python
from fastapi.middleware.cors import CORSMiddleware

_origins_raw = settings.cors_allow_origins if hasattr(settings, "cors_allow_origins") else ""
_origins = [o.strip() for o in _origins_raw.split(",") if o.strip()]

if _origins:
    app.add_middleware(
        CORSMiddleware,
        allow_origins=_origins,
        allow_credentials=False,
        allow_methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"],
        allow_headers=["Authorization", "Content-Type", "X-Client-Timezone"],
        expose_headers=[],
    )
```

Y en `APIAdmin/FastApi/service/app/config.py`:

```python
cors_allow_origins: str = ""
```

### CORS: orígenes
- **Desarrollo:** `http://localhost:5173` y `http://127.0.0.1:5173` (servidor de desarrollo
  típico de React + Vite; el puerto exacto se confirma en `/plan`).
- **Producción:** **pendiente**, configurable por variable de entorno hasta conocer el dominio
  real. No se usa `*` en producción.
- **Verificación pendiente después de P1:**
  `OPTIONS /api/admin/analytics/users/total` con `Origin`, `Access-Control-Request-Method: GET`
  y `Access-Control-Request-Headers: authorization,x-client-timezone,content-type` → 200 con
  `access-control-allow-origin` y `access-control-allow-headers` que incluyan ambos.

---

## 14. Cambios separados por componente (qué corrige cada uno)

| Componente | Cambios requeridos |
|---|---|
| APIAdmin | D1 (screen time por total diario usuario), D2 (divisor con población completa), D3 (competencias por instancia grupal + métricas), D4 (endpoint por marca), D5 (bloquear admin de `.env` en producción), P7/P9 (mejoras de caché y OpenAPI). |
| ETL + modelo de datos | D3 (nuevo contrato/estructura para competencia-participación-finalización); D4 (ingestar y persistir `device_brand` desde origen). |
| FrontAdmin | Adaptar D6 (sin región), mostrar país con % global, mantener "Última consulta" (no último ETL), tratar `null` como "Sin datos", etiquetar "No informado" para ausentes y mostrar claramente unidad/filtro en cada gráfico. |
| Coordinación App/API/Firebase | Definir contrato de Firestore para progreso de competencias y campo de marca del dispositivo; Admin/ETL solo consumen ese contrato. |

## 15. Verificación de cálculos actuales que deben corregirse

- **D1 incumplido hoy:** `average_screen_time_by_age_range` usa `AVG(fap.minutes_used)` por fila
  app-día; no suma por usuario-día primero.
- **D2 incumplido hoy (tareas):** `AVG(cnt)` sobre subconsulta de `fact_tasks GROUP BY user_id`
  excluye usuarios con cero tareas.
- **D2 incumplido hoy (desafíos):** igual patrón, y además sin datos por descarte ETL.
- **D3 no implementable hoy:** `transform_challenge` descarta todo por falta de progreso
  individual en Firestore; no se puede distinguir competencia vs participación con contrato actual.
- **D4 incumplido hoy:** solo existe `dim_users.device` (modelo/plataforma), no campo de marca.
- **D5 incumplido hoy:** `_credenciales_validas` en `auth_service` cae al admin de `.env` siempre,
  incluso en producción y ante errores de BD.
