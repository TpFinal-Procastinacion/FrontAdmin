# Mapa de features — FrontAdmin

> Área C — Notificaciones + Admin. Una única constitution para todo el módulo:
> `.specify/memory/constitution.md` (v0.1.0, borrador). Contrato compartido con APIAdmin:
> `docs/contrato-apiadmin.md` (referencias `§N` y analíticas `A1…A14` apuntan a ese documento).
>
> **Origen de esta división:** no había un listado escrito de las seis features en el
> repositorio. Esta es la propuesta registrada el 2026-10-13. Separa el dashboard según qué
> métricas ya tienen contrato estable y cuáles dependen de cambios en APIAdmin/ETL. Ajustar aquí
> si el equipo acuerda otra partición.

## Resumen

| # | Feature | Alcance | Estado del contrato | Depende de |
|---|---|---|---|---|
| 001 | `001-acceso-panel` | Login, logout, sesión, rutas protegidas, perfil/rol del autenticado, layout y navegación responsive por rol | Disponible (§1, §2, §3.1, §10) | — |
| 002 | `002-analiticas-actividad` | Usuarios registrados, usuarios activos, tiempo de pantalla por rango de edad, top 5 de apps y registros por período (A1, A2, A3, A6, A10) | Disponible salvo A3, **bloqueada por P2/D1** | 001 |
| 003 | `003-analiticas-tareas-competencias` | Tareas, desafíos y competencias (A4, A5, A7, A8, A8b, A12) | **Bloqueada en parte** (D2 para tareas; D3 y ETL para competencias) | 001, 002 (componentes) |
| 004 | `004-analiticas-demografia` | Género, país, marca de dispositivo y edad promedio (A9, A11, A13, A14) | Disponible salvo A9, **bloqueada por P5/D4** | 001, 002 (componentes) |
| 005 | `005-perfil-admin` | Ver perfil propio, cambiar email y contraseña | Disponible (§3) | 001 |
| 006 | `006-gestion-admins` | CRUD de administradores (solo SUPERADMIN) | Disponible (§4) | 001 (rol vía `/me`) |

Orden sugerido: 001 → 005 → 002 → 006 → 004 → 003.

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
- **Dependencias externas:** P1 (CORS) aplicado en APIAdmin para poder probar contra la API real.
- **Spec:** `specs/001-acceso-panel/spec.md`.

### 002-analiticas-actividad
> **Repartición actualizada el 2026-10-13** (antes: `002-dashboard-usuarios` con demografía, y A3/A6
> en 003). Ahora 002 agrupa actividad y uso; la demografía pasó a 004 y tareas/competencias a 003.
- **Incluye:** A1 usuarios registrados; A2 usuarios activos (día, semana ISO, mes, total) con
  `period_key` generado por selectores; A3 tiempo de pantalla por rango de edad (filtro de edad);
  A6 top 5 apps; A10 registros por período (barras mensuales).
- **No incluye:** tareas, desafíos y competencias (003); género, país, marca y edad promedio (004);
  filtro por región (D6); exportaciones; tiempo real.
- **Bloqueo:** A3 requiere P2 (D1, total diario por usuario, período y ponderación). Hasta entonces
  el bloque aparece como "No disponible", sin valores.
- **Contrato:** §5 (A1, A2, A3, A6, A10), §6.1–§6.4, §9, §11, §15.
- **Pendientes externos:** P2, P7 (caché y zona horaria en registros), P9 (OpenAPI).
- **Preguntas abiertas:** Q1 a Q6 en la spec.
- **Spec:** `specs/002-analiticas-actividad/spec.md`.

### 003-analiticas-tareas-competencias
- **Incluye:** A7/A8/A8b tareas (completadas / no completadas); A4, A5, A12 competencias según D3
  (competencia = instancia de desafío de un grupo; participación y finalización por usuario son
  registros separados).
- **Bloqueos:** tareas requieren P3 (D2, denominador con toda la población). Competencias requieren
  el contrato Firestore acordado entre App, API y Firebase/Integración, y luego cambios en ETL y
  API (P3, P4). Hasta entonces no se especifica la UI final de competencias.
- **Contrato:** §5, §7, §8, §9, §15.

### 004-analiticas-demografia
- **Incluye:** A9 dispositivos por marca; A11 edad promedio (adaptación string → número, "Sin
  datos" si es inválida); A13 género; A14 país con cantidad y % sobre el total global.
- **No incluye:** filtro por región (D6, pospuesto).
- **Bloqueo:** A9 requiere P5 (D4, campo de marca en origen, ETL y API). A11, A13 y A14 están
  disponibles.
- **Contrato:** §5 (A9, A11, A13, A14), §9.1, §9.2, §15.

### 005-perfil-admin
- **Incluye:** pantalla "Mi perfil" (datos de `GET /me`, ya obtenidos por 001), editar email,
  cambiar contraseña propia (con la excepción del 403 de §3.4) y limpieza de campos de contraseña.
- **Contrato:** §3.1, §3.3, §3.4, §10.

### 006-gestion-admins
- **Incluye:** listar, crear (siempre rol `Admin`), ver, editar (email, contraseña, activo) y
  eliminar (con confirmación) administradores. El SUPERADMIN no se edita ni elimina desde la UI.
  La autorización la decide el backend.
- **Contrato:** §4, §10.

## Trazabilidad con documentos existentes

- No existía ninguna spec previa en `FrontAdmin/`, así que no hubo nada que sobrescribir ni
  separar.
- Los requisitos de front que ya estaban escritos viven en la constitution (Principios I–VIII) y
  en `docs/contrato-apiadmin.md`. Cada spec los cita por sección en lugar de copiarlos.
- La spec del backend `APIAdmin/FastApi/specs/001-reportes-fastapi/spec.md` pertenece a APIAdmin
  y no se modifica. Las features de front la consumen a través del contrato.
