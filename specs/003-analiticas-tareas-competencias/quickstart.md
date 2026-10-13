# Quickstart: 003-analiticas-tareas-competencias

Guía de verificación para cuando 001 y 002 estén implementados. Hoy `FrontAdmin/` no tiene `package.json` ni código de la SPA: los comandos son los
que entregue 001 (se asume `npm`, Vite y Vitest según su plan); no se ejecutaron en este paso.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-13) |
|---|---|---|
| 001 implementado (sesión, `requestProtected`, rutas) y G-TEST resuelto | todo | pendiente |
| 002 implementado con los cambios S1–S7 | dashboard, coordinador, `DataTable`, barras | pendiente |
| APIAdmin (FastApi) en marcha con PostgreSQL y Redis y datos del ejemplo | pruebas reales | por preparar |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en el entorno de APIAdmin (P1) | navegador real | no verificado |
| Un administrador activo (Admin y otro SUPERADMIN) | roles | por crear con la herramienta de APIAdmin |

## Escenarios

### A. Con API simulada (MSW; sin backend)

1. TC3 con los tres filtros: ejemplo `{completed: 2, in_progress: 1}`; orden Completada, resto por nombre, `null` al final ("No informado").
2. `items: []`; ítem con `count` `1.5`, `-1`, `"2"`; `status` numérico; `status_filter` distinto del solicitado → error de bloque.
3. TC3 con 20 cambios rápidos de filtro y respuestas desordenadas: gana la última selección (SC-009).
4. Un bloque falla (5xx) y los demás siguen (SC-008); error de campo en un recurso compartido afecta solo al bloque propietario.
5. Logout, expiración y cambio de administrador durante una consulta: sin resultados ni errores tardíos (SC-013).
6. Contrato de adapters con las entradas de `analytics-api.md` ("Normalización numérica"), incluido `"0.6000000000000000"` en promedios y rechazo en conteos.
7. Ejemplos numéricos de formato: `0,6`, `0,004` → "Menos de 0,01", `2.0` → "2", `1` → "1 tarea por usuario", `0,5` → "0,5 competencias por usuario".
8. Disponibilidad: con TC1/TC2/TC4/TC5/TC6 `disabled` ninguna llamada a `/tasks/summary` ni `/challenges/summary` (SC-004), ni desde "Actualizar"/"Reintentar".

### B. Contra APIAdmin real (marcadas como integración; no corren sin entorno)

1. Iniciar sesión en el panel desde `http://localhost:5173` y abrir el dashboard: la llamada a `/tasks/by-status` resuelve sin error de CORS (P1).
2. Comparar TC3 contra el dataset: `Completada` y el resto de estados coinciden con la base (SC-001, SC-002).
3. Segunda carga (caché de servidor): mismos valores y mismo orden.

### C. Evidencia de habilitación (cuando se cierre cada gate)

- TC1/TC2 (P3): cargar el ejemplo de tareas (5 usuarios; 3 tareas: `completed`, `in_progress`, `completed`) y consultar con caché vacío y poblado.
  Esperado `0,6`, `0,4`, `0,2`; tabla `dim_users` vacía → `null`. Adjuntar salida y revisión de contrato.
- TC4–TC6 (P4, E2–E4): ejemplo de competencias (10 usuarios; 5 participan, 3 completan; una competencia sin participantes). Esperado `2`, `0,5`, `0,3`.
- Cambiar `availability` solo con esos adjuntos.

### D. Manual de accesibilidad y diseño

Teclado completo, foco visible, lectores de pantalla en la tabla de TC3, 320 / 768 / 1280 px sin desplazamiento horizontal de página, textos sin nombres internos.

## Qué no es evidencia

Un valor numérico presente, `0`, una prueba solo con mocks para los gates, o los cambios locales de P1/P3 sin ejecución y sin revisión.
