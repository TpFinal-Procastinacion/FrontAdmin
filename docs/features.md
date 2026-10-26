# Mapa de features — FrontAdmin

> Área C — Notificaciones + Admin. Una única constitution para todo el módulo:
> `.specify/memory/constitution.md` (v0.2.1, borrador). Contrato compartido con APIAdmin:
> `docs/contrato-apiadmin.md` (referencias `§N` y analíticas `A1…A14` apuntan a ese documento).
>
> **Origen de esta división:** no había un listado escrito de las features en el
> repositorio. Esta fue la propuesta registrada el 2026-10-13; ese día se agruparon en cuatro specs
> (perfil y gestión de administradores dentro de 004). **El 2026-10-14 el usuario confirmó mantener seis
> features**: 001 acceso y sesión; 002 actividad y uso; 003 tareas y competencias; 004 demografía y
> dispositivos; 005 perfil, email y contraseña; 006 gestión de administradores. Esta partición reemplaza
> la de cuatro. Las referencias "004 (antes 005/006)" que subsisten en 001 y 002 quedaron desactualizadas
> y deben leerse como 005 y 006. Ajustar aquí si el equipo acuerda otra partición.

## Resumen

| # | Feature | Alcance | Estado del contrato | Depende de |
|---|---|---|---|---|
| 001 | `001-acceso-panel` | Login, logout, sesión, rutas protegidas, perfil/rol del autenticado, layout y navegación responsive por rol | Disponible (§1, §2, §3.1, §10) | — |
| 002 | `002-analiticas-actividad` | Usuarios registrados, usuarios activos, tiempo de pantalla por rango de edad, top 5 de apps y registros por período (A1, A2, A3, A6, A10) | Disponible salvo A3 (**bloqueada por P2/D1**) y A10 (**bloqueada por P7**) | 001 |
| 003 | `003-analiticas-tareas-competencias` | Tareas, desafíos y competencias (A4, A5, A7, A8, A8b, A12) | **Bloqueada en parte** (D2 para tareas; D3 y ETL para competencias) | 001, 002 (componentes) |
| 004 | `004-analiticas-demografia` | Demografía y dispositivos: edad promedio, género, país con filtro por país y marca de dispositivo (A11, A13, A14, A9) | Edad (A11) y género (A13) disponibles; país (A14) **bloqueado por P10** (claves de caché); marca (A9) **bloqueada por P5/D4** | 001, 002 (componentes), 003 (disponibilidad por métrica) |
| 005 | `005-perfil-admin` | Perfil propio: "Mi perfil", editar email y cambiar contraseña | Disponible (§3, §10) | 001 |
| 006 | `006-gestion-admins` | Gestión de administradores (solo SUPERADMIN): lista, detalle, crear `Admin`, editar y eliminar | Contrato suficiente (§4, §10); incluye restablecer la contraseña de cuentas `Admin` | 001, 005 (cambios compartidos) |
| 007 | `007-diseno-interfaz` | **Transversal.** Presentación visual y experiencia de uso: estructura, acceso, dashboard, perfil, gestión de administradores y componentes/estados compartidos | Sin contrato propio; no agrega endpoints | 001–006 (se aplica a lo implementado y a lo que se implemente) |

Orden sugerido: 001 → 002 → 003 → 004 → 005 → 006. La 007 no es un paso del orden: se aplica de forma transversal y no sustituye requisitos de 001–006.

## Detalle por feature

### 007-diseno-interfaz (transversal)
- **Incluye:** dirección visual sobria (crema, superficies claras, azul oscuro, turquesa/cian con contraste verificado), requisitos de presentación de estructura, login y sesión, dashboard, perfil, gestión de administradores y estados compartidos (carga, cero, sin datos, no disponible, error, desactualizado, operaciones pendientes/exitosas/inciertas), responsive 320 px–escritorio, accesibilidad WCAG 2.2 AA y movimiento discreto.
- **No incluye:** cambios de requisitos, contratos, permisos, rutas, textos o reglas de sesión de 001–006; modo oscuro; bibliotecas de UI, fuentes remotas o de animación; nuevas pantallas. Tokens y componentes aplicados según su plan; la revisión visual en navegador y los ajustes posteriores siguen pendientes.
- **Carácter:** define cómo se ve y se comporta lo que otras features especifican; prevalecen siempre la constitución, el contrato y 001–006. Las pantallas de 005 y 006 se rigen por esta spec cuando se implementen.
- **Spec:** `specs/007-diseno-interfaz/spec.md`. **Plan:** `specs/007-diseno-interfaz/plan.md` (con `research.md`, `data-model.md`, `contracts/`, `quickstart.md`); con `tasks.md` y ejecución de presentación registrada el 2026-10-25. Referencia de tokens y contraste: `docs/diseno-interfaz.md`.

### 001-acceso-panel
- **Incluye:** pantalla de login (usuario, contraseña, zona horaria IANA); manejo de 401 en el login
  y de 422 por zona horaria; sesión con vencimiento según `expires_at`; logout; protección de rutas
  y redirección al login; reacción global a 401 (cerrar sesión) y 403 (falta de permiso); layout
  base con navegación adaptable a PC y celular; indicador "Última consulta" y aviso de
  sincronización cada 12 h como piezas del layout.
- **Incluye además (v2 de la spec):** obtención del perfil y rol con `GET /me`, navegación según
  rol (entrada de gestión solo para SUPERADMIN), mostrar/ocultar contraseña y distinción entre
  pérdida de red y sesión expirada.
- **No incluye:** contenido del dashboard, edición del perfil, cambio de contraseña ni gestión de
  admins.
- **Contrato:** §1, §2, §3.1, §3.2 (admin `.env` solo dev/qa, D5), §10, §11, §13.1 (CORS,
  bloqueante).
- **Dependencias externas:** P1 (CORS) **pendiente** en `APIAdmin/FastApi`; bloquea las pruebas
  desde el navegador contra la API real, no las pruebas con mocks.
- **Spec:** `specs/001-acceso-panel/spec.md`.

### 002-analiticas-actividad
> **Repartición actualizada el 2026-10-13** (antes: `002-dashboard-usuarios` con demografía, y A3/A6
> en 003). Ahora 002 agrupa actividad y uso; la demografía pasó a 004 y tareas/competencias a 003.
- **Implementación (2026-10-16):** entrega parcial de M1/M2/M4 en React, dentro de la ruta
  privada `/`, con filtros de actividad, estados por bloque, Reintentar, Actualizar, última
  consulta y barras/tabla del top 5. Resultados solo en memoria. M3/M5 siguen no disponibles,
  sin consultas. Evidencia simulada y validación real/manual pendiente en `quickstart.md` de 002.
- **Incluye:** A1 usuarios registrados; A2 usuarios activos (día, semana ISO, mes, total) con
  `period_key` generado por selectores; A3 tiempo de pantalla por rango de edad (filtro de edad);
  A6 top 5 apps; A10 registros por período (barras mensuales).
- **No incluye:** tareas, desafíos y competencias (003); género, país, marca y edad promedio (004);
  filtro por región (D6); exportaciones; tiempo real.
- **Bloqueos:** A3 requiere P2 (D1: total diario por usuario, promedio por usuario y promedio entre
  usuarios con igual peso, todo el historial en v1). A10 requiere P7 (zona horaria en la caché de
  registros). Hasta entonces ambos bloques aparecen como "No disponible", sin valores. P2 y P7 no
  tienen evidencia de cierre verificada para esta entrega de FrontAdmin.
- **Contrato:** §5 (A1, A2, A3, A6, A10), §6.1–§6.4, §9, §11, §15.
- **Pendientes externos:** P1 (CORS en FastApi), P2, P7, P9 (OpenAPI), confirmación de negocio
  de los límites temporales de M5 (C-M5) y confirmación con el área Android del evento que genera
  el registro de actividad (Q6).
- **P1:** se requiere evidencia del servicio FastApi real. El informe de 001 del 15/10 describe
  middleware condicional/configuración pendiente; no se certifica CORS con MSW ni con la copia Api.
- **Decisiones:** Q1–Q5 resueltas el 2026-10-13; requisitos pospuestos RP-01 a RP-04 en la spec.
- **Spec:** `specs/002-analiticas-actividad/spec.md`.

### 003-analiticas-tareas-competencias
- **Incluye:** A7/A8/A8b tareas (completadas / no completadas); A4, A5, A12 competencias según D3
  (competencia = instancia de desafío de un grupo; participación y finalización por usuario son
  registros separados). La sección vive dentro del dashboard de 002.
- **Bloqueos por métrica:** tareas por estado (A8b) opera con la API actual. Promedios de tareas
  (A7, A8) requieren P3 (D2, denominador con todos los usuarios). Cantidad de competencias (A5)
  requiere P4, contrato de Firestore y ETL, pero no P3 ni progreso individual. Promedios de
  participación y finalizaciones (A4, A12) requieren además P3, la regla de participación y la
  validación de finalizaciones. Mientras tanto quedan "No disponible por ahora"; "Sin datos" se
  reserva a una métrica habilitada con `null` legítimo.
- **Contrato:** §5, §7, §8, §9, §15.
- **Aclaraciones:** confirmadas por el usuario el 2026-10-13 (no por el equipo completo); ver la spec.
- **Pendientes externos:** vocabulario completo de estados (App/Android), regla de participación,
  validación de finalizaciones e identidad de la instancia de competencia (Firebase/Integración, App,
  API, ETL). No resueltos.
- **Spec:** `specs/003-analiticas-tareas-competencias/spec.md`.

### 004-analiticas-demografia
- **Incluye:** sección "Demografía y dispositivos" dentro del dashboard de 002. A11 edad promedio
  (adaptación de string numérico; `null` → "Sin datos para calcular la edad promedio"; valor inválido
  → error); A13 género; A14 país con distribución global y país seleccionado (cantidad y % sobre el
  total global); A9 distribución por marca de dispositivo.
- **No incluye:** tiempo de pantalla por edad (002), tareas y competencias (003), perfil (005),
  gestión de administradores (006), listados individuales, edición de datos demográficos,
  exportaciones, filtro por región (D6, pospuesto), modelo de dispositivo como bloque adicional
  (decisión del 2026-10-14: fuera de v1) ni porcentajes calculados en el panel.
- **Bloqueos por métrica:** A9 requiere P5 (D4, campo de marca en origen, ETL y API); A14 requiere P10
  (claves de caché de `/country` sin colisiones; el endpoint puede devolver datos cruzados); A11 y A13
  están disponibles. Mientras tanto A9 y A14 quedan "No disponible por ahora". "Sin datos" se reserva a
  una métrica habilitada cuyo resultado legítimo sea `null`.
- **Contrato:** §5 (A9, A11, A13, A14), §9.1–§9.3, §12–§15.
- **Pendientes externos:** P5, P10, P11 (ETL: conservar al usuario con edad inválida como `null`), E5
  (vocabulario de género), P1 (CORS) y P9 (OpenAPI). Ninguno está aplicado.
- **Spec:** `specs/004-analiticas-demografia/spec.md`.

### 005 (carpeta por crear): perfil propio
- **Incluye:** pantalla "Mi perfil" (datos de `GET /me`, ya obtenidos por 001), editar email, cambiar
  contraseña propia (con la excepción del 403 de §3.4) y limpieza de campos de contraseña. Contrato:
  §3.1, §3.3, §3.4, §10. Antes 005.

### 006-gestion-admins
- **Incluye:** listar, ver, crear (siempre rol `Admin`), editar (email y estado activo/inactivo), restablecer la contraseña de cuentas `Admin` (acción separada; decisión Q-1, 2026-10-14) y eliminar (con confirmación explícita), solo para `SUPERADMIN`, en la ruta `/administradores` reservada por 001.
  El SUPERADMIN no se edita, restablece ni elimina desde la UI. La autorización la decide el backend. Contrato: §4, §10. Antes 006.
- **No incluye:** perfil y contraseña propios (005), crear SUPERADMIN, cambiar rol o `username`, revocar sesiones, acciones masivas, exportaciones, paginación ni gestión de usuarios de la app.
- **Pendientes externos:** P1 (middleware presente; configuración de origen y verificación real de `POST`/`PATCH`/`DELETE` pendientes; bloquea la integración real), P6/D5 y PE-1 (bloquean producción), PE-2 (desactivar, eliminar o restablecer no revoca tokens) y PE-3/PE-4; observaciones nuevas PG-1 a PG-3. Ninguno está aplicado.
- **Spec:** `specs/006-gestion-admins/spec.md`. **Plan:** `specs/006-gestion-admins/plan.md` (con `research.md`, `data-model.md`, `quickstart.md` y `contracts/`); con `tasks.md` y ejecución de presentación registrada el 2026-10-25.

## Equivalencias con la numeración anterior

| Antes | Ahora |
|---|---|
| 004 `004-analiticas-demografia` | 004 `004-analiticas-demografia` (demografía y dispositivos) |
| 005 `005-perfil-admin` | 005 (perfil propio) |
| 006 `006-gestion-admins` | 006 (gestión de administradores) |
| "004 (antes 005/006)" en 001 y 002 (propuesta de cuatro features del 2026-10-13, reemplazada) | 005 y 006 |

## Trazabilidad con documentos existentes

- No existía ninguna spec previa en `FrontAdmin/`, así que no hubo nada que sobrescribir ni
  separar.
- Los requisitos de front que ya estaban escritos viven en la constitution (Principios I–VIII) y
  en `docs/contrato-apiadmin.md`. Cada spec los cita por sección en lugar de copiarlos.
- La spec del backend `APIAdmin/FastApi/specs/001-reportes-fastapi/spec.md` pertenece a APIAdmin
  y no se modifica. Las features de front la consumen a través del contrato.


Implementación de 007 (2026-10-25): tokens compartidos con contraste automatizado, layout con salto al contenido y main único, navegación y páginas de estado, avisos/controles comunes, presentación del dashboard y sus tablas, perfil y gestión de administradores con tabla, insignias y diálogo. Sin cambios de reglas de negocio ni nuevas dependencias. Evidencia automática en el quickstart; V-1–V-8 y la auditoría visual real continúan pendientes.
