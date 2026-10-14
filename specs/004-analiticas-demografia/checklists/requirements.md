# Specification Quality Checklist: Analíticas de Demografía y Dispositivos

**Purpose**: Validar completitud y calidad de la spec antes de `/speckit-clarify` y `/speckit-plan`
**Created**: 2026-10-14
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación en los requisitos (no se eligen bibliotecas, router, estado ni pruebas; los endpoints y campos aparecen como referencias de contrato, igual que en 002 y 003)
- [x] Enfocada en valor para el administrador y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Sin marcadores `[NEEDS CLARIFICATION]`: las aclaraciones planteadas (modelo de dispositivo, partición en seis features, mensaje compartido) se resolvieron el 2026-10-14; los pendientes P5, P10, P11, E5 y E6 son externos, con responsable y condición de cierre
- [x] Sin placeholders, requisitos de ejemplo ni comentarios de la plantilla de Spec Kit
- [x] Requisitos testeables y sin ambigüedad
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 6 historias: base sin usuarios, datos incompletos, edad válida/texto/`null`/inválida (fuera de 0–120 o mal formada = error), categorías conocidas/desconocidas/no informadas, denominadores, país bloqueado y, una vez habilitado, con y sin usuarios, "No informado" no seleccionable, cambio rápido, porcentaje redondeado, marca ausente o solo modelos, respuestas incompatibles, fallos aislados, sesión y uso en PC/celular/teclado
- [x] Casos límite identificados (usuarios descartados por el ETL, "No informado" como filtro, país que desaparece, caché cruzada, porcentaje redondeado a 0, un conteo de 1, etiquetas vacías, variantes de escritura)
- [x] Alcance acotado con exclusiones explícitas (002, 003, 005 perfil, 006 gestión de administradores, listados, edición, exportaciones, región, modelo de dispositivo) y requisitos pospuestos RP-01 a RP-04
- [x] Dependencias y supuestos identificados (001, 002 y 003 sin asumir implementación, P1, P5, P9, P10, P11, E5, E6)
- [x] Porcentajes: no se exige suma 100; coherencia con el denominador verificada con ±0,01 solo como defensa adicional; "Menos de 0,01 %" únicamente con redondeo confirmado por el contrato (no se inventa el umbral)

## Contrato y trazabilidad

- [x] Cada métrica documenta endpoint, parámetros, respuesta, cálculo, población, unidad, alcance temporal, tratamiento de `null`/ausentes, denominador, visualización y diferencias
- [x] Cálculos verificados **por lectura** contra `analytics_router.py`, `analytics_service.py`, `analytics_repository.py`, `analytics_dto.py`, `analytics_cache.py`, `config.py`, `openapi-apiadmin.json`, `tablaGeneralAdmin.sql`, `transformers.py` y `etl_firestore_to_postgres.py`; no se ejecutó la API
- [x] No se inventaron campos, filtros ni capacidades: no existe campo de marca en origen, ETL, tabla ni API (verificado por búsqueda); no existe filtro por región ni de edad
- [x] Denominador de género y de país documentado (todos los usuarios sincronizados de `dim_users`, también con filtro de país); el requisito de % global con país seleccionado se cumple en el cálculo actual, pero DD3 queda bloqueada por la caché (P10)
- [x] Diferencias registradas: `avg_age` sin `response_model` y de tipo variable; §9.1 alineado (inválido = error, `null` = sin datos); `sin dato` de género mezcla ausentes y otras respuestas; filtro de país exacto y sin acceso a ausentes; clave de caché con `lower()` y espacio `global` (también `?country=` vacío); `/devices` devuelve modelo o plataforma; ETL que descarta al usuario completo por edad inválida y afecta todas las estadísticas; redondeo de A14 no documentado
- [x] Marca no deducida desde modelos ni mostrada como modelo adicional; DD4 "No disponible por ahora", sin consulta ni valores, con habilitación deliberada por métrica (mecanismo de 003)
- [x] Caché de países: la validación de etiqueta se declara defensa adicional, no garantía; no se da por resuelto el problema desde el frontend y la parte afectada (todas las consultas a `/country`) queda bloqueada hasta corregir y verificar P10
- [x] Mensaje de métrica bloqueada unificado en "No disponible por ahora" (002, 003 y 004); "Sin datos" reservado a una consulta habilitada con resultado legítimo sin datos suficientes
- [x] Ninguna cifra se deriva combinando respuestas ni cambiando denominadores; la respuesta filtrada de país se valida solo con sus propios datos

## Feature Readiness

- [x] Dependencias de 001, 002 y 003 registradas sin redefinir sesión, roles, rutas, contenedor ni contratos de bloque
- [x] Admin y SUPERADMIN cubiertos; sin acciones de creación, edición, eliminación ni exportación
- [x] Sección "Demografía y dispositivos" definida para convivir con las demás secciones del dashboard
- [x] Constitution Principios I, II, V, VI, VII y VIII reflejados (v0.2.1)
- [x] `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `quickstart.md` y `contracts/` de 004 no generados; sin código implementado; APIAdmin, ETL y modelo de datos sin modificar (P5, P10 y P11 siguen como pendientes externos)

## Notes

- **Contrato suficiente y métrica habilitada**: DD1 (edad promedio) y DD2 (género). **Bloqueadas**: DD3 (país) por P10 y DD4 (marca) por P5.
- **Decisiones del usuario (2026-10-14)** registradas como confirmación del usuario, sin atribuir aprobación al equipo completo. La spec aún no pasó por `/speckit-clarify`.
- **Por confirmar**: DP-7 (el bloqueo de país abarca la distribución global y el país seleccionado; puede relajarse solo para la global si el usuario acepta la exposición residual) y las propuestas DP-1 a DP-6.
- **Documentación compartida actualizada en esta tarea**: `docs/features.md` (seis features), `docs/contrato-apiadmin.md` (§9.1 alineado; §9.2, §9.3, §13 con P10 y P11, §14, §15 y filas A9, A11, A13, A14) y las referencias de numeración de la spec 003 (spec, plan y checklist; sin cambiar sus requisitos). Las referencias "004 (antes 005/006)" de 001 y 002 siguen sin actualizar.
- **Verificación de procedimiento**: los scripts de Spec Kit son solo de Bash y no corren en este equipo (WSL sin distribución); el directorio, la spec y `.specify/feature.json` se crearon a mano siguiendo `speckit-specify`. No existe `.specify/extensions.yml`, por lo que no hay hooks que ejecutar.
- **Evidencia pendiente**: la lectura de código no sustituye una prueba real contra APIAdmin con el conjunto de referencia (en particular el % global con país seleccionado), que requiere P1.
