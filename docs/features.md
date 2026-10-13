# Mapa de features — FrontAdmin

> Área C — Notificaciones + Admin. Una única constitution para todo el módulo:
> `.specify/memory/constitution.md` (v0.2.1, borrador). Contrato compartido con APIAdmin:
> `docs/contrato-apiadmin.md` (referencias `§N` y analíticas `A1…A14` apuntan a ese documento).
>
> **Origen de esta división:** no había un listado escrito de las features en el
> repositorio. Esta fue la propuesta registrada el 2026-10-13 y se **reorganizó el mismo día en cuatro
> specs por decisión del usuario**: 001 acceso y sesión; 002 actividad y uso; 003 tareas y
> competencias; 004 demografía, perfil propio y gestión de administradores. La versión anterior tenía
> seis; los antiguos 005 (perfil) y 006 (gestión de administradores) pasan a 004 y se conservan como
> "antes 005/006" para trazabilidad. Ajustar aquí si el equipo acuerda otra partición.

## Resumen

| # | Feature | Alcance | Estado del contrato | Depende de |
|---|---|---|---|---|
| 001 | `001-acceso-panel` | Login, logout, sesión, rutas protegidas, perfil/rol del autenticado, layout y navegación responsive por rol | Disponible (§1, §2, §3.1, §10) | — |
| 002 | `002-analiticas-actividad` | Usuarios registrados, usuarios activos, tiempo de pantalla por rango de edad, top 5 de apps y registros por período (A1, A2, A3, A6, A10) | Disponible salvo A3 (**bloqueada por P2/D1**) y A10 (**bloqueada por P7**) | 001 |
| 003 | `003-analiticas-tareas-competencias` | Tareas, desafíos y competencias (A4, A5, A7, A8, A8b, A12) | **Bloqueada en parte** (D2 para tareas; D3 y ETL para competencias) | 001, 002 (componentes) |
| 004 | `004-…` (carpeta por crear; aún no existe) | Demografía (A9, A11, A13, A14), perfil propio (antes 005) y gestión de administradores (antes 006) | Demografía disponible salvo A9 (**bloqueada por P5/D4**); perfil (§3) y gestión (§4) disponibles | 001, 002 (componentes) |

Orden sugerido: 001 → 002 → 003 → 004.

## Detalle por feature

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
- **Incluye:** A1 usuarios registrados; A2 usuarios activos (día, semana ISO, mes, total) con
  `period_key` generado por selectores; A3 tiempo de pantalla por rango de edad (filtro de edad);
  A6 top 5 apps; A10 registros por período (barras mensuales).
- **No incluye:** tareas, desafíos y competencias (003); género, país, marca y edad promedio (004);
  filtro por región (D6); exportaciones; tiempo real.
- **Bloqueos:** A3 requiere P2 (D1: total diario por usuario, promedio por usuario y promedio entre
  usuarios con igual peso, todo el historial en v1). A10 requiere P7 (zona horaria en la caché de
  registros). Hasta entonces ambos bloques aparecen como "No disponible", sin valores. P2 y P7 no
  están aplicados en APIAdmin.
- **Contrato:** §5 (A1, A2, A3, A6, A10), §6.1–§6.4, §9, §11, §15.
- **Pendientes externos:** P1 (CORS en FastApi), P2, P7, P9 (OpenAPI), confirmación de negocio
  de los límites temporales de M5 (C-M5) y confirmación con el área Android del evento que genera
  el registro de actividad (Q6).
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

### 004 (carpeta por crear): demografía, perfil propio y gestión de administradores
> **Reorganización del 2026-10-13:** reúne el antiguo 004 (demografía), 005 (perfil) y 006 (gestión de
> administradores). Aún no tiene spec; el nombre de la carpeta se fija al crearla.
- **Demografía (antes 004):** A9 dispositivos por marca; A11 edad promedio (adaptación string →
  número, "Sin datos" si es inválida); A13 género; A14 país con cantidad y % sobre el total global.
  No incluye filtro por región (D6, pospuesto). Bloqueo: A9 requiere P5 (D4, campo de marca en
  origen, ETL y API); A11, A13 y A14 están disponibles. Contrato: §5 (A9, A11, A13, A14), §9.1,
  §9.2, §15.
- **Perfil propio (antes 005):** pantalla "Mi perfil" (datos de `GET /me`, ya obtenidos por 001),
  editar email, cambiar contraseña propia (con la excepción del 403 de §3.4) y limpieza de campos de
  contraseña. Contrato: §3.1, §3.3, §3.4, §10.
- **Gestión de administradores (antes 006):** listar, crear (siempre rol `Admin`), ver, editar
  (email, contraseña, activo) y eliminar (con confirmación). El SUPERADMIN no se edita ni elimina
  desde la UI. La autorización la decide el backend. Contrato: §4, §10.

## Equivalencias con la numeración anterior

| Antes | Ahora |
|---|---|
| 004 `004-analiticas-demografia` | 004 (parte demografía) |
| 005 `005-perfil-admin` | 004 (parte perfil propio) |
| 006 `006-gestion-admins` | 004 (parte gestión de administradores) |

## Trazabilidad con documentos existentes

- No existía ninguna spec previa en `FrontAdmin/`, así que no hubo nada que sobrescribir ni
  separar.
- Los requisitos de front que ya estaban escritos viven en la constitution (Principios I–VIII) y
  en `docs/contrato-apiadmin.md`. Cada spec los cita por sección en lugar de copiarlos.
- La spec del backend `APIAdmin/FastApi/specs/001-reportes-fastapi/spec.md` pertenece a APIAdmin
  y no se modifica. Las features de front la consumen a través del contrato.
