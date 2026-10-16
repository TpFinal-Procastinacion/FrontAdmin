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
  Las analíticas de 003–004, el perfil (005) y la gestión de administradores (006) están pendientes.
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

- Constitución del módulo: `.specify/memory/constitution.md`.
- Mapa de features: `docs/features.md`.
- Contrato con APIAdmin: `docs/contrato-apiadmin.md` y `docs/openapi-apiadmin.json`.

- Spec, plan y tareas de 001: `specs/001-acceso-panel/`.
- Implementación, evidencia por fases y verificaciones pendientes de 002:
  `specs/002-analiticas-actividad/quickstart.md` y `tasks.md`.
- Guía paso a paso de pruebas de 002, con y sin FastApi:
  `specs/002-analiticas-actividad/manual-checks.md`.
