# Tiempo de pantalla y registros habilitados — 19/11/2026

Implementado por pedido explícito del usuario: corregir M3 y M5 y retirar del panel TC4, TC5 y TC6. Esta revisión reemplaza el bloqueo de M3/M5 y la decisión temporal pendiente C-M5 de la documentación anterior. Los endpoints de competencias se conservan para compatibilidad; sus bloques ya no se muestran ni se cargan desde el dashboard.

## M3 — tiempo diario por rango de edad

`APIAdmin/FastApi/service/app/repositories/analytics_repository.py`, método `average_screen_time_by_age_range`: suma las apps por usuario/día, promedia los días de cada usuario y después promedia entre usuarios. Cada usuario pesa lo mismo. Rango inclusivo, todo el historial; excluye edades desconocidas y usuarios sin días registrados. Los días ausentes no cuentan como cero. Un día registrado con cero minutos sí cuenta. La clave única usuario/fecha/package de la tabla evita duplicados. `null` significa sin datos; cero es un resultado válido.

La caché pasa a `screen-time:age:v2` para evitar reutilizar cálculos anteriores. El frontend ofrece edades enteras 0–120, inicialmente todo el rango, y atajos 10–15 y 16–20. Muestra rango, unidad, hora de consulta y estados de error, vacío y resultado anterior.

## M5 — registros por mes de alta

Decisión aplicada para completar el pedido: los buckets y los límites usan la zona de la sesión del administrador, fijada explícitamente en SQL. Los filtros son 7/30/90/365 días completos anteriores a hoy, intervalo `[desde, hasta)`: incluye exactamente el inicio y excluye exactamente la medianoche de hoy. `all` no acota fechas e incluye hoy. No se incluyen usuarios sin fecha de registro. Los meses sin registros no se inventan; el primero y el último pueden ser parciales.

La caché `registration-age:v2` incluye zona efectiva, período y ambos límites. La clave cambia al cambiar el día local, incluso antes de vencer el TTL. Se agregaron selector con etiquetas explícitas, barras mensuales, tabla accesible y estado vacío específico. El contrato HTTP conserva `period`, `labels`, `values` y `percentages` opcional; el consumidor valida períodos, meses reales, unicidad y conteos y ordena cronológicamente.

## Evidencia

Backend preciso: revisión de los métodos anteriores y `users_by_registration_period` de `app/services/analytics_service.py`, fechada 19/11/2026. No se atribuye un commit inexistente.

`APIAdmin/FastApi/service/scripts/check_activity_metrics.py` verifica PostgreSQL, HTTP y Redis reales mediante tablas temporales y prefijo efímero de caché que se elimina al terminar. Verifica M3=75 en frío/caliente, igual peso, edades inclusivas, deduplicación, ausencia de días/edad, null y cero. Verifica M5 en UTC y Buenos Aires, ambos órdenes de consulta y caché caliente, cambio de mes y cortes antes/exactamente/después; `all` y población vacía. No escribe ejemplos en las tablas reales.

Pruebas adicionales: integración HTTP de backend para ambos endpoints; pruebas de consultas, sesión, filtros, resultados, estados y accesibilidad del frontend. La comprobación en Chromium usa la API real y escritorio/móvil. No se afirma aprobación formal de otras áreas del equipo.

Decisión de habilitación: M3 y M5 habilitadas en `src/analytics/availability.ts` para cumplir el pedido del usuario del 19/11/2026; esta nota identifica contrato, implementación y evidencia.
