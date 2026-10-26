# Cambios compartidos: implementación de 004

**Revisión: 2026-10-25.** SD-1 a SD-8 tienen las capacidades del alcance disponible implementadas y verificadas.
La entrega previa ya usaba un módulo propio de 004, igual que 003; se conserva esa arquitectura y se documentan
las equivalencias en vez de declarar cambios que no se hicieron en los archivos de 002/003. SD-4 sí modifica los
componentes compartidos. El alcance de país/marca condicionado a contratos continúa pendiente.

## Capacidades reutilizadas y auditadas (T001–T004)

- Sesión de 001: `generation`, `adminId`, `timezone`, `rol`, `sessionAbortSignal`, limpieza/401 y rutas protegidas.
- `requestProtected` único, `Promise<unknown>`, `query: Record<string, string | number>`. `client.test.ts` verifica
  codificación sin alterar espacios, tildes, São Tomé, apóstrofos, `&`, `=` y `%`.
- Dashboard de 002/003: tres secciones y un “Actualizar”; filtros y pruebas previos conservados.
- `QueryTimestamp` y `DataFreshnessNotice` compartidos; tokens y foco globales de 001.
- Sin nuevas dependencias ni cambios de backend, ETL, autenticación o almacenamiento.

## Aplicación y equivalencias (T005–T023)

| Id | Estado / ruta final | Evidencia y límite |
|---|---|---|
| SD-1 | Equivalente local aplicado: `src/analytics/demographics/types.ts` | DD1–DD4, resultados, disponibilidad, slots, filtro, estados; no generaliza tipos de 002 |
| SD-2 | Equivalente local aplicado: `demographics/availability.ts`, `resources.ts`, `store.ts` | P5/P10 y sus motivos; DD3 gobierna dos identidades, sin endpoints/adapters registrados; `reviewRef` obligatorio |
| SD-3 | Equivalente local aplicado: `demographics/adapters/common.ts` | Conteo seguro, porcentaje finito y promedio con rango/string por campo; pruebas unitarias |
| SD-4 | Aplicado a `src/components/analytics/HorizontalBarChart.tsx`, `DataTable.tsx` | Filas genéricas con cantidad y texto secundario, caption/encabezados, posición como clave; 002 conserva la interfaz `items` |
| SD-5 | Infraestructura aplicada: `demographics/filters.ts`, `types.ts`, `store.ts` | Selección exacta en memoria, opciones de filas ya ordenadas y selección ausente preservada; UI/orden de país pendientes de G-P10 |
| SD-6 | Infraestructura aplicada: `demographics/resources.ts`, `store.ts` | Key codificada, slots activeKey/requestId, aborto, promesa compartida, descarte antes de guardar; 20 cambios simulados y finally viejo |
| SD-7 | Equivalente local aplicado: `demographics/percent.ts`, `formatters.ts` | Tres reglas, revisión por endpoint, es-AR, un decimal de edad, singular con 1; país sigue unconfirmed |
| SD-8 | Equivalente local aplicado: `demographics/store.ts`, `useDemographics.ts` | Abort de sesión borra éxitos, slots y país; cambio de scope destruye store; sin persistencia |

Las equivalencias locales no afirman que `AnalyticsProvider`, `reducer.ts` o `queries.ts` de 002 hayan sido
ampliados. `store.ts` concentra la coordinación de 004 y `DashboardPage.tsx` ya compone su actualización con 002/003.
La disponibilidad productiva sigue cerrada para DD3/DD4; inyección de recursos sintéticos es solo evidencia de pruebas.

## Dependencias externas (lectura de código; ninguna cerrada por mocks)

| Id | Responsable | Estado 2026-10-25 | Evidencia pendiente |
|---|---|---|---|
| P5 | App/Firebase, ETL, APIAdmin | Sin contrato de marca; ETL sigue model/platform | Campo y conteo por usuario, regla multidispositivo, contrato y prueba real |
| P10 | APIAdmin / QA | `analytics_service.py` sigue usando país en minúsculas y clave global | Corrección aplicada, revisión y matriz de colisión real |
| P11 | ETL / QA | `UserRecord.age` limita 0–120 y `_safe_validate` descarta inválidos | Conservar usuario con edad NULL y verificar en ejecución |
| E5 | App / APIAdmin | Sin lista cerrada nueva | Vocabulario y separación de otra respuesta/ausencia |
| E6 | APIAdmin | Sin revisión contractual nueva de A14 | Confirmar precisión del porcentaje de país |
| P1 | APIAdmin / QA | Configuración efectiva y navegador real sin verificar | Preflight desde origen del panel y consulta autenticada en navegador |
| P9 | APIAdmin | Edad sigue sin response_model | OpenAPI completo; no bloquea DD1 |

La spec y `docs/contrato-apiadmin.md` permanecen sin cambios. Estado de DP-1 a DP-7, matriz de trazabilidad
y separación de evidencia simulada/real/manual en `../quickstart.md`.
