# Contrato de interfaz: sección "Tareas y competencias"

**Feature**: `003-analiticas-tareas-competencias`. Presentación dentro del dashboard de 002. Textos en español, sin detalles internos (FR-042).

## Composición

Sección `h2` "Tareas y competencias" bajo el dashboard de 002, con el aviso "Los datos se sincronizan desde la app cada 12 horas" y la leyenda de alcance
"Todo el historial disponible". Seis bloques independientes (cada uno una región con título propio):

| Bloque | Presentación | Filtro propio | Unidad |
|---|---|---|---|
| TC1 Promedio de tareas registradas por usuario | indicador | no | tareas por usuario |
| TC2 Promedio de tareas completadas / no completadas por usuario (título según filtro, FR-016) | indicador | sí: Completadas (default) / No completadas | tareas por usuario |
| TC3 Tareas por estado | barras horizontales + tabla accesible | sí: Todos los estados (default) / Completadas / No completadas | tareas |
| TC4 Competencias | indicador | no | competencias |
| TC5 Competencias en las que participa cada usuario (promedio) | indicador | no | competencias por usuario |
| TC6 Desafíos completados por usuario (promedio) | indicador | no | desafíos completados por usuario |

Hoy solo TC3 está habilitado. Los demás muestran el mensaje de "No disponible por ahora" de `analytics-api.md`, con título y sin valor, sin selector (TC2, FR-017), sin
"Reintentar", sin "Última consulta".

## Estados de un bloque habilitado

| Estado | Contenido |
|---|---|
| Carga | indicador de carga con nombre accesible; no muestra valores de otra selección |
| Valor | número formateado + unidad + filtro vigente en texto + "Última consulta: DD/MM/AAAA HH:MM"; `0` se muestra como valor |
| Sin datos (promedio `null`) | "Sin datos para calcular el promedio" + hora de consulta |
| Vacío (TC3 `items: []`) | mensaje del filtro vigente; sin barras ni ceros |
| Error | mensaje claro por causa (red, servidor, permiso, otro) + "Reintentar" |
| Desactualizado | último resultado de la misma key + aviso + hora original + "Reintentar" |
| Respuesta inválida | mensaje de error genérico + "Reintentar"; sin datos |

TC3: la descripción de "No completadas" aclara que incluye todos los estados distintos de completada (FR-010). Una fila por estado; el contenedor se desplaza si no entran.

## Filtros

Control nativo con etiqueta visible ("Estado de las tareas") por bloque; el texto del valor vigente se repite en el cuerpo del bloque. Se aplica al elegir; cambiar uno solo
afecta a su bloque y no limpia ni reconsulta a los otros. Mientras se carga la nueva selección no se muestra el resultado de la anterior.

## Actualizar y errores globales

"Actualizar" (del dashboard) reconsulta solo los bloques habilitados con sus filtros actuales; no dispara ETL ni promete datos nuevos; nunca consulta los `disabled`.
La hora "Última consulta" es la de la consulta del panel, no la de la última sincronización. 401/vencimiento/logout/cambio de administrador cierran o limpian como en 001/002;
403 se informa en el bloque.

## Formatos

`Intl` `es-AR`: conteos enteros con separador de miles; promedios hasta 2 decimales sin ceros finales; `0 < v < 0,01` → "Menos de 0,01"; concordancia de número en la unidad
(singular solo con el entero 1). TC3 muestra el valor al lado de cada barra y la tabla repite estado, cantidad y unidad.

## Accesibilidad y diseño

- Barras decorativas fuera del árbol accesible; la tabla es la alternativa siempre visible, con `caption` (métrica, unidad, filtro), `th scope` y orden igual al de las barras.
- Estados de carga/error con `role="status"`/`role="alert"` según corresponda, sin re-anunciar bloques no afectados.
- Operable por teclado, foco visible, orden de tabulación = orden visual; no depende solo del color.
- Tokens de 001 (crema, azul oscuro, azul claro); sin desplazamiento horizontal de la página desde 320 px.
