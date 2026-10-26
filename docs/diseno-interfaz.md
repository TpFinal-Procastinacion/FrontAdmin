# Diseño de interfaz — referencia viva

> Referencia breve de la feature [`007-diseno-interfaz`](../specs/007-diseno-interfaz/spec.md). Es la **única** descripción de los valores de tokens y de las combinaciones de contraste verificadas. La implementación vive en `src/styles/tokens.css` (fuente única de valores); si difieren, se corrige el CSS o se actualiza este documento en el mismo cambio. Qué hacer y cómo validarlo: [plan](../specs/007-diseno-interfaz/plan.md), [contrato de componentes](../specs/007-diseno-interfaz/contracts/ui-components.md) y [quickstart](../specs/007-diseno-interfaz/quickstart.md).

Estado: **valores del plan implementados el 2026-10-25 por indicación del usuario; revisión visual y ajustes posteriores pendientes**. Constitución VII: no son códigos de marca oficiales.

## Dirección visual

Panel de trabajo sobrio: fondo crema, superficies blancas con borde fino, texto azul oscuro, turquesa solo para la acción principal, el elemento activo y el gráfico. Un único nivel de elevación (borde en bloques; sombra solo en diálogos). Sin degradados, vidrio, ilustraciones ni modo oscuro. Iconos propios en SVG en línea, de un solo trazo.

## Tokens (`src/styles/tokens.css`)

Se conservan los nombres existentes (los usan 001 y 002) y se agregan los nuevos. `--color-accent` se migró de `#8fd3f4` al turquesa de acción `#0b6b80`.

| Grupo | Token | Valor | Uso |
|---|---|---|---|
| Fondo | `--color-bg` | `#fbf6e9` | Fondo de página (existente) |
| | `--color-surface` | `#ffffff` | Bloques, formularios, tablas, diálogos (existente) |
| | `--color-surface-sunken` | `#f3ecd8` | Cabecera de tabla, estado "no disponible", datos anteriores |
| Texto | `--color-text` | `#12284c` | Texto principal (existente) |
| | `--color-text-muted` | `#475775` | Ayudas y texto secundario (antes `#4a5a78`) |
| | `--color-primary` / `-contrast` | `#12284c` / `#ffffff` | Azul de marca (existente) |
| Acento | `--color-accent` | `#0b6b80` | Botón primario, enlaces, relleno de barras |
| | `--color-accent-hover` | `#085667` | Hover/activo del primario |
| | `--color-accent-soft` | `#d8f1f5` | Fondo del destino activo y de la selección |
| | `--color-accent-soft-text` | `#0a5568` | Texto sobre `accent-soft` si se usa el acento |
| Bordes | `--color-border` | `#d9d3bf` | Divisores y contorno de bloques (decorativo, 1,39:1 sobre crema) |
| | `--color-border-control` | `#6b7a94` | Contorno de campos, selectores y botones secundarios |
| Error | `--color-error` / `-bg` | `#a61b1b` / `#fdeaea` | Texto e icono / fondo (existentes) |
| Advertencia | `--color-warning` / `-bg` / `-border` | `#6e4300` / `#fff3d1` / `#a35f00` | Datos desactualizados, resultado incierto |
| Éxito | `--color-success` / `-bg` / `-border` | `#16603a` / `#e5f5ec` / `#2f8a57` | Operación confirmada |
| Información | `--color-info` / `-bg` / `-border` | `#0a4d66` / `#e6f4fc` / `#2c7fa3` | Avisos neutros (`-bg` existente) |
| Foco | `--color-focus` | `#0b5fff` | Anillo de foco (existente) |
| Texto | `--font-base` | pila del sistema (existente) | Sin fuentes remotas |
| | `--text-sm` / `base` / `lg` / `xl` / `2xl` / `metric` | 0.875 / 1 / 1.125 / 1.25 / 1.5 / 2 rem | Apoyo, cuerpo, bloque, sección, página, cifra |
| | `--leading-body` / `--leading-heading` | 1.5 / 1.25 | |
| | `--measure` | 65ch | Ancho máximo de párrafos |
| Espacio | `--space-1…5` | 0.25 / 0.5 / 1 / 1.5 / 2 rem (existentes) | Escala regular; se agrega `--space-6` = 3 rem |
| Forma | `--radius` / `--radius-pill` | 0.5 rem / 999px | Controles y bloques / insignias |
| Elevación | `--shadow-dialog` | `0 8px 24px rgb(18 40 76 / 0.18)` | Solo diálogos |
| Foco | `--focus-ring` | `3px solid var(--color-focus)`, desplazamiento 2px | |
| Movimiento | `--duration-fast` / `--duration-base` | 120 ms / 180 ms | Controles / diálogos |
| | `--ease-out` | `cubic-bezier(0.23, 1, 0.32, 1)` | Única curva |
| Layout | `--content-max` | 72rem | Ancho máximo del contenido |
| | `--nav-width` | 14rem | Navegación lateral |
| | `--target-min` | 2.75rem (44 px) | Controles principales y móvil |

El punto de corte del menú es `48rem` (768 px), definido por el ancho en que la barra lateral deja ≥ 34rem de contenido. Los demás ajustes usan rejillas que se adaptan al ancho disponible, no puntos de corte.

## Contraste verificado (WCAG 2.2 AA)

Calculado el 2026-10-16 con la fórmula de luminancia relativa de WCAG 2.2 (script puntual, no versionado). Mínimos: texto ≥ 4,5:1; componentes e indicadores ≥ 3:1.

| Combinación | Ratio | Requisito | Resultado |
|---|---|---|---|
| Texto `#12284c` / crema `#fbf6e9` | 13,57 | 4,5 | Cumple |
| Texto / blanco | 14,65 | 4,5 | Cumple |
| Texto / hundido `#f3ecd8` | 12,42 | 4,5 | Cumple |
| Secundario `#475775` / crema · blanco · hundido | 6,74 · 7,27 · 6,16 | 4,5 | Cumple |
| Blanco / acento `#0b6b80` (botón primario) | 6,12 | 4,5 | Cumple |
| Blanco / acento hover `#085667` | 8,28 | 4,5 | Cumple |
| Acento `#0b6b80` / blanco · crema · hundido (enlace, barra) | 6,12 · 5,68 · 5,19 | 4,5 / 3 | Cumple |
| Texto / `accent-soft` `#d8f1f5` · `#0a5568` / `accent-soft` | 12,43 · 7,09 | 4,5 | Cumple |
| Error `#a61b1b` / `#fdeaea` · blanco · crema | 6,49 · 7,52 · 6,97 | 4,5 | Cumple |
| Blanco / `#a61b1b` (botón destructivo) · hover `#8c1515` | 7,52 · 9,40 | 4,5 | Cumple |
| Advertencia `#6e4300` / `#fff3d1` | 7,70 | 4,5 | Cumple |
| Borde advertencia `#a35f00` / crema | 4,64 | 3 | Cumple |
| Éxito `#16603a` / `#e5f5ec` · borde `#2f8a57` / crema | 6,72 · 3,98 | 4,5 / 3 | Cumple |
| Información `#0a4d66` / `#e6f4fc` · borde `#2c7fa3` / crema | 8,26 · 4,17 | 4,5 / 3 | Cumple |
| Borde de control `#6b7a94` / blanco · crema · hundido | 4,34 · 4,02 · 3,68 | 3 | Cumple |
| Foco `#0b5fff` / crema · blanco | 4,75 · 5,13 | 3 | Cumple |
| Deshabilitado `#5f6b80` / `#e9ebef` | 4,51 | 4,5 (recomendado) | Cumple |
| **Hallazgo previo:** acento `#8fd3f4` / crema · blanco/`#8fd3f4` | 1,52 · 1,64 | 3 · 4,5 | **No cumple**: se reemplaza |
| **Hallazgo previo:** borde `#b9c3d6` en campos / crema | 1,64 | 3 | **No cumple**: los campos usan `--color-border-control` |

Reglas derivadas: el turquesa claro (`accent-soft`) solo es fondo, nunca texto ni borde de control; el acento nunca va como texto sobre `accent-soft` salvo `accent-soft-text`; ningún estado se comunica solo con color (siempre icono + etiqueta). Cualquier token nuevo o cambiado se agrega aquí con su ratio antes de usarse.

Tokens adicionales implementados: `--color-error-hover: #8c1515` y `--color-disabled: #5f6b80` / `--color-disabled-bg: #e9ebef` usan los pares ya incluidos en la tabla. `--color-track` es alias de `--color-surface-sunken`. `--color-overlay: rgb(18 40 76 / 0.42)` es el fondo decorativo del modal; no lleva texto. Anchos: `--form-max: 32rem`, `--login-max: 26rem`, `--dialog-max: 36rem`. Las sombras laterales de ScrollRegion usan degradados funcionales de superficie/borde para señalar el desplazamiento, sin decoración de fondo.

## Movimiento

Solo existen estos movimientos: cambio de color/fondo de controles (120 ms), retroalimentación de pulsación `scale(0.98)` en botones (instantánea al presionar, 120 ms al soltar), y entrada de diálogos (opacidad + `scale(0.98→1)`, 180 ms). Todo con `--ease-out`, sin `ease-in`, sin `transition: all` y sin animación en la navegación, el cambio de filtro, los estados de carga ni el menú móvil. Con `prefers-reduced-motion: reduce` se eliminan escala y desplazamiento y las transiciones pasan a 0 ms.

## Referencias de diseño consultadas

Consultadas en línea el 2026-10-16 (ninguna está instalada en el repositorio ni en el entorno; no se instalaron). Los archivos se leyeron de la rama `main`; el commit indica el estado de la rama al consultar.

| Skill | Archivos leídos | Revisión | Cómo se usó |
|---|---|---|---|
| Emil Kowalski, [`emil-design-eng`](https://github.com/emilkowalski/skills/blob/main/skills/emil-design-eng/SKILL.md) | `SKILL.md` hasta la sección "Spring Animations" (marco de decisión, easing, duraciones) | `2d22863` (2026-10-11) | Movimiento y respuesta de controles. Se adoptó: no animar lo frecuente, `ease-out`, < 300 ms, retroalimentación de pulsación. No se adoptó: resortes ni Motion |
| Impeccable, [`impeccable`](https://github.com/pbakaus/impeccable/blob/main/.agents/skills/impeccable/SKILL.md) | `SKILL.md` (cabecera, principios, modos) y `reference/craft-floor.md` completo | `6af45ac` (2026-10-16); versión de la skill 4.6.0 | Auditoría y consistencia. Se adoptó: modo "Operate" (precisión y restricción), estados, contraste, un solo tipo de elevación, sin borde lateral grueso, sin glifos como iconos, sin tarjetas anidadas. No se adoptó: su CLI, hooks, `PRODUCT.md`/`DESIGN.md` ni sus comandos |
| Taste Skill, [`taste-skill`](https://github.com/Leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md) | `SKILL.md` hasta el paso 3 (cabecera y flujo inicial); no se leyeron `references/` ni scripts | `f624f37` (2026-10-14) | Su descripción la excluye ("Not for dashboards or app screens"). Solo se tomó la disciplina de revisar capturas a tres anchos; se descartan sus direcciones sorteadas, imágenes y secciones de landing |

Para incorporarlas como herramientas de trabajo (opcional y fuera de 007): `npx skills@latest add emilkowalski/skills`; `npx impeccable install` (instala su binario y puede registrar hooks: requiere decisión explícita); Taste Skill, clonar el repositorio y copiar `skills/taste-skill/` a la carpeta de skills del agente. Ninguna es dependencia del frontend.
