# Modelo de presentación

Solo describe modelos de presentación. No hay entidades de negocio ni contratos de backend nuevos.

## Estado de presentación de un bloque

Se deriva de `BlockView` (002, `src/analytics/types.ts`) sin cambiarlo.

| `BlockView` (002) | Estado de presentación | Variante | Rol ARIA | Notas |
|---|---|---|---|---|
| `idle` / `loading` | Carga | `info` | `status` (polite) | `aria-busy` en el bloque; sin cifra provisional |
| `ready` + `outcome: value` | Datos disponibles | — | — | El `0` es un número |
| `ready` + `outcome: noData` | Sin datos | `neutral` | `status` | Texto de la spec del bloque |
| `ready` + `outcome: empty` | Sin datos (serie vacía) | `neutral` | `status` | Sin barras ni ejes |
| `unavailable` | No disponible | `locked` | texto asociado; sin acciones | Controles deshabilitados con `aria-describedby` |
| `error` | Error | `error` | `alert` | Con "Reintentar" |
| `stale` | Desactualizado | `warning` | `alert` | Datos visibles, fecha y hora originales, "Reintentar" |
| `invalidFilter` / `pendingFilter` con `retainedPrevious` | Resultado anterior | `neutral` | `status` | Etiqueta "Resultado anterior"; datos en fondo hundido |
| `invalidFilter` / `pendingFilter` sin dato previo | Filtro pendiente | `neutral` | `status` | Sin datos |

## Estado de una operación con cambios (005, 006)

`pendiente` → `éxito` \| `error` \| `incierto`. Presentación: pendiente = control deshabilitado + texto de progreso (`aria-busy`); éxito = `success` (`status`); error = `error` (`alert`) junto al campo o la acción; incierto = `warning` (`alert`) con texto de verificación de la feature. Los textos los define cada feature.

## Variantes de aviso

`error · warning · success · info · neutral · locked`. Cada una = icono + etiqueta textual (Error / Aviso / Éxito / Información / Sin datos / No disponible) + color de la tabla de `docs/diseno-interfaz.md`. `neutral` y `locked` usan `--color-surface-sunken`.

## Otros modelos

- **Insignia**: texto + borde; valores: rol (`Admin`, `SUPERADMIN`) y estado (`Activa`, `Inactiva`). Sin significado solo por color.
- **Token**: nombre → valor; solo en `tokens.css`; contraste en el documento de referencia.
- **Entrada de navegación**: la define `src/app/destinations.ts` (001); 007 no la modifica.
