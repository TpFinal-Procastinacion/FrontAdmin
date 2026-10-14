# Contrato de interfaz: sección "Demografía y dispositivos"

**Feature**: `004-analiticas-demografia`. Presentación dentro del dashboard de 002. Textos en español, sin detalles internos (spec FR-039).

## Composición

Sección `h2` "Demografía y dispositivos" bajo el dashboard de 002 (junto a "Actividad y uso" y "Tareas y competencias"), con el aviso "Los datos se sincronizan
desde la app cada 12 horas" y una leyenda de alcance: "Usuarios sincronizados" (la población puede excluir registros que no validan, P11; no se dice "todos los
registrados"). Cuatro bloques independientes (cada uno una región con título propio):

| Bloque | Presentación | Filtro propio | Unidad | Estado hoy |
|---|---|---|---|---|
| DD1 Edad promedio | indicador | no | años | habilitado |
| DD2 Género | barras + tabla accesible | no | usuarios y % del total de usuarios | habilitado |
| DD3 Usuarios por país | barras + tabla; tarjeta del país elegido | sí: selector de país | usuarios y % del total de usuarios de la app | **No disponible por ahora (P10)** |
| DD4 Usuarios por marca de dispositivo | barras + tabla (cuando exista contrato) | no | usuarios | **No disponible por ahora (P5)** |

Los bloques bloqueados muestran título y el mensaje de `analytics-api.md`, sin valor, sin selector (DD3), sin "Reintentar" y sin "Última consulta". No se
muestra modelo o plataforma de dispositivo en ningún bloque.

## Estados de un bloque habilitado

| Estado | Contenido |
|---|---|
| Carga | indicador con nombre accesible; no muestra valores de otra selección |
| Valor | número o distribución formateados + unidad + alcance + "Última consulta: DD/MM/AAAA HH:MM"; `0` es un valor |
| Sin datos (DD1 `null`) | "Sin datos para calcular la edad promedio" + hora de consulta |
| Vacío (distribución con `labels: []`) | "Todavía no hay usuarios sincronizados"; sin barras ni ceros |
| País sin usuarios (cuando DD3 esté habilitada) | "Sin usuarios en [país]" y "0 usuarios — 0 %" (propuesta DP-3); no es error |
| Error | mensaje por causa (red, servidor, permiso, otro) + "Reintentar" |
| Desactualizado | último resultado de la misma key + "Los datos pueden estar desactualizados" + hora original + "Reintentar" |
| Respuesta inválida | "No se pudo interpretar la respuesta" + "Reintentar"; sin datos |

## Reglas de presentación por bloque

- **DD1**: indicador "24,0 años" (1 decimal); leyenda "Usuarios sincronizados que informaron su edad"; sin distribución ni filtro.
- **DD2**: filas "Hombre", "Mujer", "No binario" y "No informado u otra respuesta" (esta última al final); cada fila con cantidad y % de la API; leyenda: "Porcentaje sobre todos
  los usuarios sincronizados, incluidos quienes no informaron". Categoría desconocida tal como llega. Sin categorías agregadas en cero.
- **DD3 (cuando se habilite)**: barras ordenadas por cantidad, "No informado" al final y dentro del gráfico; etiqueta vacía → "Sin nombre"; selector con etiqueta visible
  "País", opciones "Todos los países" y los países de la distribución (sin "No informado"), y una nota: "No se puede filtrar por país no informado". La tarjeta del país
  elegido muestra "[país]: N usuarios — P % del total de usuarios de la app". Cambiar el país no limpia ni reconsulta los demás bloques ni la distribución global.
- **DD4**: solo el estado no disponible hoy.
- **Porcentajes**: hasta 2 decimales sin ceros finales ("33,33 %", "80 %"). Cantidad positiva con 0 → según la regla del endpoint (`data-model.md` §4, research R7); cantidad 0 → "0 %".

## Actualizar y errores globales

"Actualizar" (del dashboard) reconsulta solo los bloques habilitados con sus filtros actuales; no consulta los bloqueados ni ejecuta el ETL, ni promete datos nuevos.
La hora "Última consulta" es la de la consulta del panel, no la de la última sincronización. 401/vencimiento/logout/cambio de administrador cierran o limpian como en
001/002 y vacían resultados y país seleccionado; 403 se informa en el bloque.

## Formatos

`Intl` `es-AR`: conteos enteros con separador de miles; porcentajes hasta 2 decimales; edad con 1 decimal. Concordancia de unidad (singular solo con el entero 1).

## Accesibilidad y diseño

- Barras decorativas fuera del árbol accesible; la tabla es la alternativa siempre visible, con `caption` (métrica, unidad, denominador), `th scope`, orden igual al de las barras y columna de porcentaje.
- Estados con `role="status"`/`role="alert"` según corresponda, sin re-anunciar bloques no afectados; el selector con etiqueta asociada y operable por teclado.
- Foco visible, orden de tabulación = orden visual, significado no dependiente solo del color; tokens de 001 (crema, azul oscuro, celeste); sin desplazamiento horizontal de página desde 320 px (la tabla de países desplaza solo su contenedor).
