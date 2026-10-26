# FrontAdmin

Panel Admin web del proyecto Anti-Procrastinación. Área C — Notificaciones + Admin.
Consume exclusivamente APIAdmin (`APIAdmin/FastApi`) por HTTP.

## Estado

- Frontend principal: aplicación React + TypeScript (Vite). Implementada la feature
  `001-acceso-panel` (login, sesión, guards, navegación por rol, logout y layout) con verificaciones
  manuales pendientes. La entrega parcial de `002-analiticas-actividad` está implementada en `/`:
  usuarios registrados, usuarios activos por período y top 5 de apps. Tiempo de pantalla por
  edad y registros por mes de alta muestran «No disponible por ahora» hasta cerrar sus contratos.
  La integración real y la revisión visual/lector de pantalla de 002 siguen pendientes.
  Las analíticas de 003–004, el perfil (005) y la gestión de administradores (006) tienen implementación en el frontend; sus quickstarts distinguen las comprobaciones automáticas y los pendientes de integración real.
- Pruebas: Vitest + Testing Library + MSW + vitest-axe, instalados por autorización expresa del solicitante
  (excepción registrada al Principio VIII en `specs/001-acceso-panel/plan.md`; no es validación formal del área C).
  `npm test` ejecuta la suite real (proyectos `unit` e `integration`) y falla si no encuentra pruebas. Las pruebas
  usan MSW: no verifican CORS ni la API real.
- `prototypes/legacy/`: prototipo HTML/JS anterior, conservado solo como referencia. No forma
  parte del punto de entrada ni del build (ver su README).

## Requisitos

- Node.js y npm. Verificación de esta entrega con Node 24.14.0 y npm 11.9.0.
- APIAdmin (`APIAdmin/FastApi`) en ejecución. Para usar el panel desde el navegador, la API debe
  permitir CORS desde el origen del frontend (pendiente P1 en APIAdmin).

## Configuración

1. Instalar las dependencias del lockfile: `npm ci`.
2. Copiar `.env.example` a `.env` y definir la URL de la API:

   ```
   VITE_API_BASE_URL=http://localhost:8000
   ```

   Sin esta variable la aplicación muestra un error de configuración y no arranca. `.env` no se
   versiona.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo en `http://localhost:5173` |
| `npm run build` | Typecheck + build de producción en `dist/` |
| `npm run typecheck` | `tsc --noEmit` sobre `src`, `tests` y archivos de configuración |
| `npm run lint` | ESLint (incluye `no-console`) |
| `npm test` | Vitest (una ejecución; falla si hay errores o no hay pruebas) |
| `npm run test:watch` | Vitest en modo observación |
| `npm run test:real` | Pruebas reales de analíticas/perfil; omitidas sin habilitación y entorno de pruebas (quickstart de 004/005) |
| `node scripts/verify-dashboard-browser.mjs` | Chrome real con API simulada: anchos, teclado, offline y logout; capturas/informe en .tools |

## Sesión y seguridad

- La sesión vive en `sessionStorage` (clave `frontadmin.session.v1`): se pierde al cerrar la
  pestaña. Nunca se guarda la contraseña.
- Cerrar sesión es local: la API no tiene endpoint de logout, así que el token sigue siendo
  válido en el servidor hasta su vencimiento.

## Actividad y uso

- Ambos roles consultan M1 (usuarios registrados), M2 (usuarios con actividad registrada por
  la app) y M4 (top 5, promedio de minutos por día de uso sobre todo el historial).
- M2 aplica automáticamente total/día/semana/mes con fechas validadas. La semana se elige
  desde una fecha y se envía con año y semana ISO. Q6 sigue pendiente: la interfaz no equipara
  el registro de actividad a una apertura o a uso efectivo.
- Cada bloque tiene su carga, error, Reintentar y última consulta. Actualizar consulta las tres
  métricas con sus filtros actuales. Los éxitos viven solo en memoria durante la sesión;
  ante un fallo de red se conserva únicamente el del mismo filtro con su fecha original.
- M3 sigue bloqueada por P2 (fórmula y evidencia real) y M5 por P7/C-M5 (aislamiento de zonas
  y acuerdo temporal). No emiten consultas ni se habilitan a partir de una respuesta JSON.
- FastApi debe permitir el origen del frontend y los headers `Authorization`, `Content-Type`
  y `X-Client-Timezone`. El informe local de 001 describe middleware condicional y configuración
  pendiente; P1 necesita comprobarse en la instancia real. Una prueba MSW no demuestra CORS.

## Documentación

- [Proyecto original en Linux](docs/puesta-en-marcha-linux.md): conexiones Firebase, ETL, PostgreSQL, Redis, API y frontend, sin datos de muestra; incluye verificador de solo lectura.
- [Analíticas todavía no disponibles](docs/analiticas-no-disponibles.md): seis bloques y el motivo de cada pendiente.
- [Verificación real de promedios y país](docs/verificacion-tareas-pais.md): TC1, TC2 y DD3 habilitados tras pruebas HTTP/SQL/Redis.
- Arranque completo en esta PC, pruebas reales y recorrido de la muestra: [guía de muestra local](docs/guia-muestra-local.md). Usa una base aislada con datos de prueba identificados; Firebase original sigue pendiente de acceso.

- Diseño aplicado (007), tokens, contraste y pendientes de revisión visual: [referencia de diseño](docs/diseno-interfaz.md) y [validación de 007](specs/007-diseno-interfaz/quickstart.md).

- Constitución del módulo: `.specify/memory/constitution.md`.
- Mapa de features: `docs/features.md`.
- Contrato con APIAdmin: `docs/contrato-apiadmin.md` y `docs/openapi-apiadmin.json`.

- Spec, plan y tareas de 001: `specs/001-acceso-panel/`.
- Implementación, evidencia por fases y verificaciones pendientes de 002:
  `specs/002-analiticas-actividad/quickstart.md` y `tasks.md`.
- Guía paso a paso de pruebas de 002, con y sin FastApi:
  `specs/002-analiticas-actividad/manual-checks.md`.
- Demografía y dispositivos (004): edad y género disponibles, estado independiente por bloque y
  último éxito conservado ante red/5xx. País habilitado tras cerrar P10 localmente; marca permanece bloqueada por P5, sin consultas.
  Tareas verificadas, pruebas reales y revisión manual pendiente en
  `specs/004-analiticas-demografia/quickstart.md` y `tasks.md`.

## Mi perfil

`/perfil` está disponible para Admin y SUPERADMIN desde el menú. Permite consultar usuario/rol, guardar el email
propio y cambiar la contraseña. Un cambio de contraseña confirmado cierra la sesión local con un aviso específico.
Si una escritura pierde conexión o recibe una respuesta no verificable, el panel informa un resultado no confirmado:
el email permite “Verificar” mediante una lectura, y no se repiten cambios automáticamente.

Implementación, pruebas automáticas, arnés de cuentas descartables y verificación real/manual pendiente:
`specs/005-perfil-admin/quickstart.md` y `tasks.md`. Los pendientes de backend P1/PE-1 a PE-4/P6 permanecen registrados.

## Gestión de administradores (006)

`/administradores` está disponible para SUPERADMIN: lista y detalle, creación de cuentas Admin, edición de email/estado, eliminación confirmada y restablecimiento separado de contraseña. Reutiliza cliente, guard y sesión existentes. Los resultados inciertos se comprueban manualmente; las contraseñas no se comprueban con login desde el panel. No se agregaron dependencias ni se modificó APIAdmin.

Evidencia automática y pendientes reales/manuales: `specs/006-gestion-admins/quickstart.md` y `tasks.md`. La preparación de cómo levantar el sistema y la muestra corresponde al paso siguiente acordado con el usuario.


## Diseño de interfaz (007)

Se aplicó la presentación compartida a login, navegación, páginas de estado, dashboard, perfil y gestión de administradores. Las tablas se desplazan dentro de un contenedor con nombre y foco; los estados tienen icono y texto, y los diálogos preservan Cancelar como foco seguro. No se modificaron contratos, permisos ni llamadas a la API. Las comprobaciones automáticas complementan la revisión visual real, que sigue pendiente para el paso de pruebas acordado.
