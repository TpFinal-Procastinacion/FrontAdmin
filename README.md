# FrontAdmin

Panel Admin web del proyecto Anti-Procrastinación. Área C — Notificaciones + Admin.
Consume exclusivamente APIAdmin (`APIAdmin/FastApi`) por HTTP.

## Estado

- Frontend principal: aplicación React + TypeScript, **todavía no implementada**. Su diseño y
  tareas están en `specs/001-acceso-panel/` y `specs/002-analiticas-actividad/`.
- `prototypes/legacy/`: prototipo HTML/JS anterior, conservado solo como referencia. No forma
  parte del punto de entrada ni del build (ver su README).

## Documentación

- Constitución del módulo: `.specify/memory/constitution.md`.
- Mapa de features: `docs/features.md`.
- Contrato con APIAdmin: `docs/contrato-apiadmin.md` y `docs/openapi-apiadmin.json`.

Los comandos de instalación, configuración (`.env`) y ejecución se agregan cuando 001 entregue el
setup (tareas 001 T054 y 002 T074).
