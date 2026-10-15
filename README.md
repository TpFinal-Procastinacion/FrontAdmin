# FrontAdmin

Panel Admin web del proyecto Anti-Procrastinación. Área C — Notificaciones + Admin.
Consume exclusivamente APIAdmin (`APIAdmin/FastApi`) por HTTP.

## Estado

- Frontend principal: aplicación React + TypeScript (Vite). Implementada la feature
  `001-acceso-panel` (login, sesión, guards, navegación por rol, logout y layout). Las
  analíticas (002–004), el perfil (005) y la gestión de administradores (006) están pendientes.
- Pruebas: Vitest + Testing Library + MSW + vitest-axe, instalados por autorización expresa del solicitante
  (excepción registrada al Principio VIII en `specs/001-acceso-panel/plan.md`; no es validación formal del área C).
  `npm test` ejecuta la suite real (proyectos `unit` e `integration`) y falla si no encuentra pruebas. Las pruebas
  usan MSW: no verifican CORS ni la API real.
- `prototypes/legacy/`: prototipo HTML/JS anterior, conservado solo como referencia. No forma
  parte del punto de entrada ni del build (ver su README).

## Requisitos

- Node.js 18 o superior y npm.
- APIAdmin (`APIAdmin/FastApi`) en ejecución. Para usar el panel desde el navegador, la API debe
  permitir CORS desde el origen del frontend (pendiente P1 en APIAdmin).

## Configuración

1. Instalar dependencias: `npm install`.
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

## Sesión y seguridad

- La sesión vive en `sessionStorage` (clave `frontadmin.session.v1`): se pierde al cerrar la
  pestaña. Nunca se guarda la contraseña.
- Cerrar sesión es local: la API no tiene endpoint de logout, así que el token sigue siendo
  válido en el servidor hasta su vencimiento.

## Documentación

- Constitución del módulo: `.specify/memory/constitution.md`.
- Mapa de features: `docs/features.md`.
- Contrato con APIAdmin: `docs/contrato-apiadmin.md` y `docs/openapi-apiadmin.json`.

- Spec, plan y tareas de 001: `specs/001-acceso-panel/`.
