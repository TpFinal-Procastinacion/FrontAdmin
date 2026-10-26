# Contrato FrontAdmin ↔ APIAdmin (v1)

> **Estado:** borrador verificado contra el código y la API en ejecución, actualizado con
> decisiones cerradas D1–D6 el 2026-10-13.
> Área C. Basado en la constitution de FrontAdmin v0.2.1 (borrador).
> **No** implica acuerdo escrito del equipo completo: los cambios de contrato propuestos (§13)
> requieren implementación y validación entre áreas antes de `/speckit-specify` final.

## 0. Fuentes verificadas

**Revisión local 26/10/2026 — P3 para tareas y P10 aplicados y comprobados.** TC1/TC2 y país están habilitados: [evidencia, hashes y comandos](verificacion-tareas-pais.md). Tareas: total o grupo / todos los usuarios sincronizados; población vacía → `null`. País: `country:v2:all` o `country:v2:filter:<SHA256 del texto exacto>`. Esta actualización prevalece sobre las observaciones históricas de “sin aplicar” de este documento. No cierra P3 para desafíos ni P2/P4/P5/P7/P11. La extracción del Firebase original sigue pendiente de acceso autorizado.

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
| A2 | Usuarios activos día/semana/mes/total (filtro) | `/users/active?period=day\|week\|month\|total&period_key=…` | `{"period":"week","period_key":"2026-40","active_users":1}`; `total` → `{"active_users":1}` (sin `period`/`period_key`) | usuarios | `COUNT(DISTINCT user_id)` en `fact_user_activity` con fecha que coincide con `period_key` (§6). `total` = usuarios con al menos 1 día de actividad en toda la historia | Tarjeta + selector de período y clave | Forma distinta para `total` (el adapter la normaliza); "activo" = existe documento `activity/{fecha}` en Firestore. **Q6 sin confirmar:** falta confirmar con el área Android qué evento crea ese documento; la UI no lo presenta como "abrir" o "usar" la app |
| A3 | Promedio tiempo en pantalla por rango de edad (10-15 / 16-20) | `/screen-time/age-range?min_age&max_age` (int ≥0, min ≤ max, ambos inclusivos) | `{"age_range":"0-120","avg_minutes":45.0}`; sin datos → `{"age_range":"10-15","avg_minutes":null}` | **minutos por usuario por día** | **Objetivo D1 (igual peso por usuario; v1 = todo el historial, sin parámetro de período):** (1) por cada usuario y día con datos, `total_diario_usuario = SUM(minutes_used)` sumando todas sus apps, sin duplicar registros usuario-día-app; (2) por usuario, `promedio_usuario = AVG(total_diario_usuario)` sobre sus días con datos registrados; (3) resultado = `AVG(promedio_usuario)` entre los usuarios con `age` en el rango (inclusivo) y al menos un día registrado. Un día sin registros no se fuerza a cero; los usuarios sin días quedan fuera. Sin usuarios que cumplan → `null`. Ejemplo en §6.4 | Tarjeta por rango; barras comparativas si se consultan varios rangos (una llamada por rango) | **Propuesta P2 pendiente, no aplicada:** hoy la API calcula `AVG(minutes_used)` por registro app-día. FrontAdmin mantiene M3 bloqueada hasta que P2 esté aplicada y registrada (§6.4 y §13) |
| A4 | Promedio de competencias por usuario | `/challenges/summary` → `avg_challenges_per_user` | `{"total_challenges":0,"avg_challenges_per_user":null,"avg_completed_challenges_per_user":null}` | competencias/usuario | **Objetivo D2+D3 (confirmado por el usuario, 2026-10-13):** numerador = participaciones usuario–competencia (un usuario cuenta una vez por competencia; no se infieren desde membresías de grupo); denominador = todos los usuarios registrados (incluye ceros). Si población=0 → `null` (*sin datos*). | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas; además falta modelo para competencias en Firestore/ETL (§8 y §15) |
| A5 | Cantidad de competencias totales | idem → `total_challenges` | `0` | competencias | **Objetivo D3:** una competencia = instancia de desafío asociada a un grupo (`group_id + challenge_id`), no una fila por participante. Una competencia sin participantes cuenta como una; un desafío del catálogo sin instancia asociada a un grupo no cuenta (confirmado por el usuario, 2026-10-13). | Tarjeta | **Actual a corregir:** hoy `COUNT(*) fact_challenges` cuenta registros por usuario-participante, no competencias únicas |
| A6 | Top 5 apps por promedio de tiempo en pantalla | `/apps/top5` | `{"labels":["Instagram"],"values":[45.0],"percentages":null}` | **minutos** (promedio por registro usuario-día) | `AVG(minutes_used)` por `package_name`, orden desc y desempate por `app_label` asc, `LIMIT 5`. La etiqueta es `app_label` (`NULL` → "sin dato") | Barras horizontales, eje "min promedio por día de uso" | Alcance v1 confirmado (Q2): promedio por registro usuario-día de cada app, todo el historial, sin días sin uso, sin filtros ni mínimo de usuarios (la UI lo indica). Apps sin `app_label` aparecen como "No informado"; puede haber menos de 5 |
| A7 | Promedio de tareas por usuario | `/tasks/summary?status=all\|completed\|not-completed` → `avg_tasks_per_user` | `{"avg_tasks_per_user":1.0,"avg_completed_tasks_per_user":0.0,"status_filter":"all"}` | tareas/usuario | **Objetivo D2:** numerador = **todas** las tareas, de cualquier estado (incluido `status NULL`); el filtro `status` **no** afecta este campo (solo afecta A8); denominador = todos los usuarios registrados (incluye usuarios con 0 tareas). Si población=0 → `null` (*sin datos*). | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas en `fact_tasks`. El numerador ya ignora el filtro (verificado en `tasks_summary`); la redacción anterior "numerador según filtro" se retiró |
| A8 | Promedio de tareas realizadas (filtro completadas / no completadas) | idem → `avg_completed_tasks_per_user` | `status=not-completed` → `{"avg_completed_tasks_per_user":1.0,…}` | tareas/usuario | `status=all` o `completed`: cuenta `status='completed'`. `not-completed`: cuenta `status!='completed'` | Tarjeta con selector Completadas / No completadas | ⚠️ Con `not-completed`, el campo `avg_completed_tasks_per_user` **contiene el promedio de NO completadas**: el adapter lo interpreta según `status_filter` (§7). `status=completed` y `all` devuelven lo mismo |
| A8b | (complemento) Tareas por estado | `/tasks/by-status?status=all\|completed\|not-completed` | `{"status_filter":"all","items":[{"status":"pending","count":1}]}` | tareas | `COUNT(*) GROUP BY status` | Barras por estado (con conteo) | Los valores de `status` son libres (§7) |
| A9 | Usuarios por dispositivo | `/devices` | `{"labels":["sin dato","Samsung Galaxy S25"],"values":[4.0,1.0],"percentages":null}` | usuarios | **Objetivo D4:** distribución por **marca** (Samsung, Motorola, Huawei, etc.); modelo puede quedar adicional. Ausente → "No informado". | Barras con cantidad (y % opcional calculado en front; spec 004 no lo calcula en v1, RP-02) | **Actual a corregir:** hoy solo hay `device` (modelo/plataforma, `model or platform` del ETL). Falta campo de marca en origen y ETL (§15). **Bloqueada en FrontAdmin (P5)**: no se infiere la marca ni se muestra el modelo como bloque adicional en v1 |
| A10 | Usuarios por tiempo desde el registro (barras, filtro de rango) | `/registration-period?period=last_week\|last_month\|last_3_months\|last_year\|all` + header `X-Client-Timezone` | `{"period":"last_year","labels":["2026-09"],"values":[3.0],"percentages":null}` | usuarios por **mes de registro** (`YYYY-MM`) | `COUNT(*)` por `to_char(registered_at,'YYYY-MM')`. Períodos acotados: `registered_at >= hoy 00:00 local − N días` y `registered_at <= hoy 00:00 local` (N = 7/30/90/365; incluye un registro exactamente a las 00:00 de hoy). `all`: sin límites. Excluye `registered_at` NULL | Barras por período (mes) | Alcance v1 (Q1): registros por mes de alta; la distribución por antigüedad de las cuentas queda pospuesta (§12). **P7 bloquea M5 en FrontAdmin** mientras la API pueda devolver resultados de otra zona horaria (§6.3, §13). Bucket mensual en **UTC** y caché sin zona horaria. Los períodos acotados dejan fuera los registros de hoy posteriores a las 00:00; `all` sí los incluye (C-M5: confirmación de negocio pendiente). Son cohortes por mes, no "antigüedad" |
| A11 | Promedio de edad | `/age/average` | `{"avg_age":18.0}` (1.ª llamada) / `{"avg_age":"18.0000000000000000"}` (desde caché) | años | `AVG(age)` excluyendo NULL | Tarjeta, 1 decimal | El tipo varía; el adapter lo normaliza (§9.1). `null` = sin datos; un valor inválido es error, no "sin datos" |
| A12 | Promedio de desafíos/competencias completadas por usuario | `/challenges/summary` → `avg_completed_challenges_per_user` | `null` | competencias completadas/usuario | **Objetivo D2+D3 (confirmado por el usuario, 2026-10-13):** numerador = finalizaciones individuales válidas (evidencia por participante según contrato por acordar; completar el desafío grupal no prueba que cada integrante lo completó); denominador = todos los usuarios registrados (incluye ceros). Si población=0 → `null`. | Tarjeta | **Actual a corregir:** hoy divide solo por usuarios con filas y no existe base confiable en Firestore/ETL |
| A13 | % por género | `/gender` | `{"labels":["sin dato","Mujer"],"values":[4.0,1.0],"percentages":[80.0,20.0]}` | usuarios y % | 3 categorías fijas `Hombre`/`Mujer`/`No binario`; **todo otro valor o NULL → "sin dato"**. % = `count/COUNT(dim_users)*100`, redondeado a 2 decimales | Barras con cantidad y % | "sin dato" mezcla ausentes con valores no reconocidos (§9.2). La población son usuarios efectivamente sincronizados (§9.2, P11) |
| A14 | % por país (con país seleccionado: cantidad y % global) | `/country?country=<exacto>` (opcional) | Global `{"labels":["sin dato","Argentina"],"values":[4.0,1.0],"percentages":[80.0,20.0]}`; `?country=Argentina` → `{"labels":["Argentina"],"values":[1.0],"percentages":[20.0]}` | usuarios y % | `COUNT GROUP BY country`. % siempre sobre el **total global** de `dim_users` (también con filtro) | Barras con cantidad y %; con filtro: tarjeta con cantidad y "% del total" | D6 aprobado: **sin filtro por región en v1**. Región queda pospuesta (§12, §13). **Bloqueada en FrontAdmin por P10** (la clave de caché de `/country` puede devolver datos cruzados, §9.2 y §13). El redondeo a 2 decimales del `%` es el observado en el código, aún no confirmado como regla contractual para A14 |

---

## 6. `period_key` y zona horaria

### 6.1 Formatos exactos (verificados en SQL)
| `period` | Formato de `period_key` | Ejemplo | Comparación SQL |
|---|---|---|---|
| `day` | `YYYY-MM-DD` | `2026-10-01` | igualdad exacta contra `activity_date` |
| `week` | Año ISO + número de **semana ISO** (lunes a domingo, 2 dígitos con cero a la izquierda, sin `W`). Patrón SQL: `IYYY-IW` | `2026-40`, `2026-05` | `to_char(activity_date,'IYYY-IW')` |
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
- **Bloqueo en FrontAdmin (P7):** mientras la clave de caché no distinga la zona, la API puede
  devolver el resultado calculado para otra zona. FrontAdmin mantiene M5 "No disponible por ahora"
  y no consulta el endpoint hasta que P7 se aplique y su versión de contrato quede registrada. Si
  tras P7 el agrupamiento mensual sigue siendo UTC, la UI lo aclara en lenguaje simple.

### 6.4 Período, días incluidos y ponderación de D1 (screen time por rango de edad)

Definición aprobada (spec 002, Q4): **cada usuario tiene el mismo peso**.
- Unidad: minutos por usuario por día.
- Paso 1: para cada `user_id` y `usage_date` con datos, sumar todas las apps
  (`SUM(minutes_used)`) para obtener el total diario del usuario, sin duplicar registros
  usuario-día-app.
- Paso 2: para cada usuario, promediar sus totales diarios sobre los **días con datos
  registrados** (su promedio diario).
- Paso 3: promediar esos promedios diarios entre los usuarios con `age` dentro del rango (ambos
  extremos incluidos).
- Inclusión: solo entran usuarios con al menos un día de uso registrado; los demás quedan fuera. Un
  día sin datos **no** se imputa como 0. Si ningún usuario cumple, `avg_minutes = null`.
- Período v1: todo el historial disponible; no hay parámetro ni selector de período (requisito
  pospuesto RP-03 de la spec 002). La UI lo indica con "Todo el historial disponible".

**Ejemplo** (rango 10–15). Ana (12 años) tiene 2 días: 60 min (Instagram 40 + YouTube 20) y 40 min,
promedio diario 50. Bruno (14 años) tiene 4 días: 120, 100, 80 y 100 min, promedio diario 100.
Carla (11 años) no tiene días registrados y queda fuera. Resultado: (50 + 100) / 2 = **75 min por
usuario por día**. No son válidos: 83,3 (500 / 6, promedio por par usuario-día), 71,4 (500 / 7,
promedio de registros app-día, el cálculo actual) ni 62,5 (días ausentes de Ana como cero).

Estado actual: **P2 no está aplicado**. El endpoint calcula `AVG(minutes_used)` por registro
app-día, no recibe filtro de período y usa todo `fact_app_usage` disponible. El alcance temporal de
v1 ya coincide; falta corregir la fórmula. FrontAdmin mantiene M3 bloqueada hasta que P2 se aplique.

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
- La UI muestra "No disponible por ahora" (sin consulta ni valor), con la nota "La app todavía no
  registra el progreso de desafíos por usuario" en TC5 y TC6. No muestra "0" ni "Sin datos":
  `total_challenges: 0` hoy significa "no hay datos cargados". "Sin datos" queda reservado a una
  métrica habilitada cuyo resultado legítimo sea `null` (§9.3). No se sustituye por datos de grupos.
  (Decisión del usuario, 2026-10-13; reemplaza el "Sin datos" anterior.)
Definición aprobada D3:
- **Competencia** = instancia de desafío asociada a un grupo (`group_id + challenge_id`). Esa pareja
  solo alcanza si cada ejecución del mismo desafío en el grupo tiene un `challenge_id` distinto; el
  repositorio no lo garantiza (§8, identidad pendiente).
- Participación/progreso/finalización de cada usuario = registros separados.
- Objetivo funcional confirmado por el usuario (2026-10-13, no por el equipo completo): TC4 cuenta
  competencias distintas (no participantes; una sin participantes cuenta una); TC5 = participaciones
  ÷ todos los usuarios; TC6 = finalizaciones individuales válidas ÷ todos los usuarios.
- No se infiere participación desde la membresía de grupo ni finalización desde el cierre del
  desafío grupal: requieren vínculo o regla explícita acordada con App/API/Firebase.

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
`default=str`. Regla del adapter (alineada el 2026-10-14: una respuesta inválida **no** se convierte
en ausencia de datos):
```
null                                   → "Sin datos para calcular la edad promedio"
number finito en [0, 120]              → valor
string que matchea /^\d+(\.\d+)?$/ y  → Number(valor)   (adaptación admitida por este contrato)
  cuyo número está en [0, 120]
cualquier otro (undefined/ausente, negativo, mayor que 120, NaN, texto no numérico,
  booleano, objeto, arreglo)           → respuesta inválida = error del bloque (nunca 0 ni "Sin datos")
```
El rango 0–120 sale del ETL (`age` entero entre 0 y 120; propuesta pendiente de confirmación). `null` aparece
si no hay usuarios o ninguno informó su edad (la API no los distingue). Se muestra con 1 decimal: "18,0 años".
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

**Alineado el 2026-10-14 (feature 004):**
- **Población.** Las distribuciones y el promedio de edad cuentan usuarios **efectivamente sincronizados** en
  `dim_users`. El ETL descarta al usuario completo si un campo del perfil no valida (por ejemplo, edad que no
  sea un entero entre 0 y 120), de modo que la población puede ser menor que la de origen: no equivale
  necesariamente a "todos los usuarios registrados". Corrección requerida del ETL: P11 (§13).
- **País "No informado".** `/country` global incluye `sin dato` (país ausente), que se muestra "No informado" en la
  distribución y cuenta en el denominador. **No se ofrece como filtro**: `?country=` compara por igualdad con el texto
  recibido y no puede seleccionar ausentes. Esta limitación se informa en la interfaz; no se excluye del gráfico ni del denominador.
- **Caché de `/country`.** La clave es `country:{país en minúsculas}` y `country:global` para la consulta sin filtro (incluido un valor vacío,
  que Python trata como falso). Dos países que difieren solo por mayúsculas, un país llamado "global" o `?country=` vacío comparten
  clave con otra consulta y pueden devolver datos cruzados durante el TTL de 900 s, aunque la respuesta sea una forma válida. Validar la etiqueta
  devuelta es una defensa adicional, no garantiza que cantidades o porcentajes sean correctos. Corrección requerida de APIAdmin: P10 (§13).
  **FrontAdmin mantiene `/country` "No disponible por ahora" hasta que P10 esté aplicada y verificada.**
- **Porcentaje redondeado.** A13 documenta redondeo a 2 decimales; A14 usa el mismo `ROUND(…, 2)` en el código pero no lo documenta como regla
  contractual. El panel muestra "Menos de 0,01 %" solo para cantidad positiva con porcentaje `0` cuando el contrato confirma ese redondeo
  del endpoint; "0 % por redondeo" solo si se confirma que el redondeo es la causa sin conocer la precisión; y "0 %" tal como llega en
  otro caso. Con cantidad cero se muestra "0 %".

### 9.3 Cero, null, vacío, carga y error
- `0` es un dato válido y se muestra "0".
- `null` en un promedio de una métrica **habilitada** significa "Sin datos" (no hubo filas para
  promediar). Una métrica sin cálculo o datos suficientes (P3, P4) muestra "No disponible por
  ahora", sin consulta ni valor; no se le aplica "Sin datos".
- `labels: []` significa estado vacío: "No hay datos para este filtro".
- Error de red o 5xx: tarjeta en estado de error con botón "Reintentar"; no se muestra un 0.
- Cada tarjeta o gráfico tiene su propio estado. Al cambiar un filtro se descarta la respuesta en
  vuelo de la selección anterior (con id de petición o `AbortController`).
- **Resultados conservados (spec 002, Q3, confirmado):** el último resultado correcto de cada
  bloque y filtro se guarda solo en memoria durante la sesión abierta. Si la conexión falla se
  sigue mostrando con aviso de desactualización y su fecha y hora de consulta originales. Se elimina
  al recargar, cerrar sesión o cambiar de administrador. Nunca se muestra el resultado de un filtro
  anterior como si correspondiera al nuevo.
- **M3 y M5 bloqueadas:** mientras P2 (M3) o P7 (M5) no estén aplicadas, el estado es "No disponible
  por ahora", sin consulta ni valores.
- **Mensaje compartido (confirmado el 2026-10-14):** todas las métricas bloqueadas de 002, 003 y 004 usan
  "No disponible por ahora" (con el motivo en lenguaje no técnico cuando corresponda), sin consulta ni valores. En 004
  quedan así la marca de dispositivo (P5) y el país (P10). "Sin datos" se reserva a una métrica habilitada cuyo
  resultado legítimo no tenga datos suficientes (por ejemplo, `avg_age: null`).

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

- **v1, sin endpoint nuevo.** Son tres conceptos distintos:
  - **Hora de consulta:** la UI muestra **"Última consulta: DD/MM/AAAA HH:MM"**, la fecha y hora
    locales de la última respuesta exitosa del front para ese bloque, rotulada explícitamente como
    *consulta*. Un resultado conservado tras un fallo muestra su consulta original.
  - **Frecuencia del ETL:** texto fijo "Los datos se sincronizan desde la app cada 12 horas". No es
    la hora del último ETL, que la API no informa.
  - **TTL de caché de APIAdmin** (300, 600 o 900 s): detalle interno; la UI no lo muestra ni lo
    menciona.
  Ninguna hora se presenta como la del último ETL ni se deduce del cron o del TTL.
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
| Tiempo de pantalla "de los usuarios" | Promedio por registro app-día | Debe corregirse a D1 (P2): total diario por usuario, promedio por usuario y promedio entre usuarios con igual peso (§6.4) |
| Distribución de usuarios por **antigüedad** de la cuenta (RP-01) | Solo existe el conteo por mes de alta | Pospuesto en v1 (spec 002, Q1). Requiere endpoint nuevo; v1 muestra registros por mes de alta |
| Evolución temporal de usuarios activos (RP-02) | Un total por consulta | Pospuesto en v1 (spec 002, Q5). Requiere endpoint de serie |
| Selector temporal para tiempo de pantalla por edad (RP-03) | Sin parámetro de período | Pospuesto en v1 (spec 002, Q4): todo el historial |
| Filtros o mínimo de usuarios en el top 5 de apps (RP-04) | Sin parámetros | Pospuesto en v1 (spec 002, Q2) |
| Listado de grupos | Sin endpoint | Fuera de v1 |
| Fecha del último ETL | Sin endpoint | §11 |
| **Histogramas** | Ningún endpoint devuelve una distribución numérica con intervalos | **No se usan** en v1 |

---

## 13. Cambios de contrato y correcciones requeridas (NO aplicados aún)

| # | Propuesta | Motivo | Prioridad |
|---|---|---|---|
| P1 | **Agregar `CORSMiddleware`** en `APIAdmin/FastApi/service/app/main.py` (la instancia objetivo, arrancada con `uvicorn app.main:app`), con orígenes configurables por env, métodos y headers del front | **Verificado: el preflight devolvía 405 sin headers CORS.** Revisado el 2026-10-13: `main.py` sigue sin `CORSMiddleware` y ningún archivo define `CORS_ALLOW_ORIGINS`. Las afirmaciones previas de "aplicado y verificado" en specs de FrontAdmin no tenían respaldo y se corrigieron; `APIAdmin/Api` (`allow_origins=["*"]`) es otra instancia y no verifica FastApi | **Bloqueante** de la integración desde el navegador (no de pruebas con mocks); sin aplicar |
| P2 | Corregir D1 en `/screen-time/age-range` con igual peso por usuario: (1) total diario por usuario sumando todas sus apps sin duplicar; (2) promedio diario por usuario sobre sus días con datos; (3) promedio entre los usuarios del rango de edad. Sin usuarios sin días ni días ausentes como cero; todo el historial en v1; documentar período y días incluidos (§6.4, con ejemplo) | Hoy promedia registros individuales por app (`AVG(minutes_used)` por fila app-día) | Alta. **Bloquea M3 en FrontAdmin**; sin aplicar |
| P3 | Corregir D2 para promedios de tareas/competencias: divisor = todos los usuarios de la población (incluye ceros); población vacía => `null` | Hoy divide solo por usuarios con filas | Alta |
| P4 | Implementar D3: modelar competencia (instancia grupal) separada de participación/progreso/finalización por usuario | Modelo actual no distingue claramente y ETL descarta desafíos. La cantidad de competencias (A5) puede habilitarse con identidad, modelo, carga y conteo correctos sin progreso individual; A4 y A12 requieren además datos individuales y P3 | Alta |
| P5 | Implementar D4: distribución por **marca** con campo explícito de origen (sin inferencia heurística de modelo) | Hoy solo hay `device` (modelo/plataforma) | Alta |
| P6 | D5: deshabilitar fallback de admin fijo en `production`; mantener opcional en `development/qa` | Hoy el fallback funciona en cualquier entorno, incluso si falla la BD | Alta |
| P7 | Incluir zona horaria en clave de caché de `/registration-period` y revisar bucket en zona cliente | Evitar resultados cruzados entre zonas | Media en la API; **bloqueante de M5 en FrontAdmin** mientras pueda devolver resultados de otra zona horaria; sin aplicar |
| P8 | D6: región fuera de v1 (requisito pospuesto), mantener país + porcentaje global | Decisión de alcance | Media |
| P9 | Completar OpenAPI con `response_model` faltantes y tipado de errores/edad | Contrato más auditable para frontend | Baja |
| P10 | **Caché de `/country`** (APIAdmin): separar las claves de la consulta global y de las filtradas con un prefijo propio, e identificar el país con el mismo criterio que usa el contrato y el SQL (igualdad exacta: sin `lower()`; el valor se codifica o se hashea de forma que no pueda colisionar con la clave global); tratar `?country=` vacío sin que escriba en la clave global. Probar con "Argentina"/"argentina", "Global"/"global" y `?country=` vacío, con caché fría y caliente y con consultas intercaladas de otros clientes | Hoy `country:{país.lower()}` y `country:global` comparten espacio: una consulta puede recibir datos cruzados durante el TTL (900 s) sin que la respuesta sea inválida (§9.2) | Alta. **Bloquea `/country` en FrontAdmin** (distribución global y país seleccionado) hasta que esté aplicada y verificada; sin aplicar |
| P11 | **ETL**: conservar al usuario cuando solo la edad no valida (edad fuera de 0–120 o no entera) y cargar `age` como `NULL`, siempre que los demás datos necesarios sean válidos | Hoy `_safe_validate` descarta al usuario completo: desaparece de todos los denominadores y distribuciones (§9.2) | Media. No bloquea; mientras tanto la población son usuarios efectivamente sincronizados; sin aplicar |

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

### 13.2 Nota para el responsable de APIAdmin (preparada, no enviada)

`APIAdmin/ResumenApi.md` (línea 106) dice que `main.py` agrega `CORSMiddleware` con
`allow_origins=["*"]` en dev/qa y `[]` en otros entornos. Eso no coincide con el código:

- `APIAdmin/FastApi/service/app/main.py`: no registra `CORSMiddleware`.
- `APIAdmin/Api/service/app/main.py`: registra `allow_origins=["*"]` sin distinguir entorno.

Propuesta: corregir el resumen para indicar a qué instancia se refiere y aplicar P1 (§13.1) en
FastApi, que es la instancia que consume FrontAdmin. FrontAdmin no modifica archivos de APIAdmin.

---

## 14. Cambios separados por componente (qué corrige cada uno)

| Componente | Cambios requeridos |
|---|---|
| APIAdmin | D1 (screen time: total diario por usuario, promedio por usuario y promedio entre usuarios, P2; propuesto, sin aplicar), D2 (divisor con población completa), D3 (competencias por instancia grupal + métricas), D4 (endpoint por marca, P5), D5 (bloquear admin de `.env` en producción), P7/P9 (mejoras de caché y OpenAPI; P7 sin aplicar bloquea M5 en FrontAdmin), P10 (claves de caché de `/country`; sin aplicar, bloquea `/country` en FrontAdmin). |
| ETL + modelo de datos | D3 (nuevo contrato/estructura para competencia-participación-finalización); D4 (ingestar y persistir `device_brand` desde origen); P11 (conservar al usuario con edad inválida como `NULL`). |
| FrontAdmin | Adaptar D6 (sin región), mostrar país con % global, mantener "Última consulta" con fecha y hora (no último ETL), distinguir TTL de caché, frecuencia del ETL y hora de consulta, conservar resultados solo en memoria (§9.3), mantener M3 y M5 "No disponible" hasta aplicar P2 y P7, y mantener A9 (marca) y A14 (país) "No disponible por ahora" hasta aplicar P5 y P10, tratar `null` de una métrica habilitada como "Sin datos" (y una métrica sin cálculo, como "No disponible por ahora"), etiquetar "No informado" para ausentes y mostrar claramente unidad/filtro en cada gráfico con mensajes sin nombres de módulos ni detalles de caché. |
| Coordinación App/API/Firebase | Definir contrato de Firestore para progreso de competencias y campo de marca del dispositivo; Admin/ETL solo consumen ese contrato. |

## 15. Verificación de cálculos actuales que deben corregirse

- **D1 incumplido hoy:** `average_screen_time_by_age_range` usa `AVG(fap.minutes_used)` por fila
  app-día; no suma por usuario-día primero ni promedia por usuario antes de promediar entre
  usuarios (§6.4). Corrección propuesta (P2), sin aplicar.
- **P7 sin aplicar:** la clave de caché de `/registration-period` no incluye la zona horaria (§6.3).
- **D2 incumplido hoy (tareas):** `AVG(cnt)` sobre subconsulta de `fact_tasks GROUP BY user_id`
  excluye usuarios con cero tareas.
- **D2 incumplido hoy (desafíos):** igual patrón, y además sin datos por descarte ETL.
- **D3 no implementable hoy:** `transform_challenge` descarta todo por falta de progreso
  individual en Firestore; no se puede distinguir competencia vs participación con contrato actual.
- **D4 incumplido hoy:** solo existe `dim_users.device` (modelo/plataforma), no campo de marca.
- **P10 sin aplicar (caché de `/country`):** la clave usa `country.lower()` y comparte `country:global`; puede devolver datos cruzados (§9.2).
- **P11 sin aplicar (ETL):** `transform_user` descarta al usuario completo si la edad no es un entero entre 0 y 120 (§9.2).
- **D5 incumplido hoy:** `_credenciales_validas` en `auth_service` cae al admin de `.env` siempre,
  incluso en producción y ante errores de BD.
