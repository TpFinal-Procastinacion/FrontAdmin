# Research: Diseño de interfaz

Decisiones con sus alternativas. Valores concretos: [`docs/diseno-interfaz.md`](../../docs/diseno-interfaz.md). Fecha: 2026-10-16.

## R1. Fuente única de tokens
- **Decisión**: propiedades CSS personalizadas en `src/styles/tokens.css`; se conservan los nombres existentes y se agregan los nuevos. No hay espejo en TypeScript.
- **Motivo**: ya lo consumen `global.css` y los CSS Modules de 002; evita duplicar valores; no requiere herramientas.
- **Alternativas**: objeto TypeScript + generación de CSS (descartada: sin necesidad, agrega paso de build); Tailwind o similar (descartada: nueva dependencia sin necesidad documentada, Constitución VIII).

## R2. Turquesa con contraste
- **Hallazgo**: el acento actual `#8fd3f4` da 1,52:1 sobre crema y 1,64:1 con texto blanco: no sirve para texto, botón ni borde.
- **Decisión**: turquesa oscuro `#0b6b80` como acento (6,12:1 con blanco; 5,68:1 sobre crema), con una versión suave `#d8f1f5` solo como fondo.
- **Alternativas**: botón con fondo celeste y texto azul oscuro (12:1, pero pierde el carácter de acción principal y se confunde con el estado activo); azul oscuro como acción primaria (cumple, pero el turquesa no tendría función).

## R3. Cabecera clara en lugar del bloque azul
- **Decisión**: cabecera blanca con borde inferior; el azul oscuro queda para texto. El panel es una herramienta de trabajo y el bloque oscuro compite con los datos (brief: "decoración que compita con los datos").
- **Alternativa**: conservar cabecera azul con texto blanco (cumple contraste; más pesada visualmente).
- **Estado**: es una propuesta de diseño, no aprobada.

## R4. Estructura y puntos de corte
- **Decisión**: un solo punto de corte (`48rem`) para pasar de barra lateral a menú; el resto con rejillas autoadaptables.
- **Motivo**: la barra lateral de 14rem deja 34rem para contenido a 768 px; por debajo, las métricas quedan estrechas. A 200 % de zoom en un monitor de 1280 px se obtiene el diseño móvil, que es el comportamiento deseado.
- **Alternativa**: puntos de corte por dispositivo (descartada: acoplada a anchos concretos).

## R5. Menú móvil
- **Decisión**: conservar el *disclosure* existente (botón + región), sin superposición ni trampa de foco.
- **Motivo**: es un menú corto (≤ 3 destinos); el patrón modal exigiría gestión de foco innecesaria. Impeccable lo respalda ("un modal para una tarea que no necesita interrupción" es un patrón a evitar).
- **Alternativa**: cajón lateral modal (descartada).

## R6. Estados de datos
- **Decisión**: reutilizar `Alert` (ampliado) como representación de cada estado; el cero se muestra como número; "no disponible" usa un fondo hundido, icono de candado y etiqueta propia. Sin spinner: "Consultando…" con espacio reservado.
- **Motivo**: un solo mecanismo accesible (roles `status`/`alert`) y distinción por icono + texto + estructura (SC-003).
- **Interpretación de la spec**: "datos atenuados" para el resultado anterior se resuelve con fondo diferenciado y etiqueta, **sin reducir la opacidad** del texto, para no perder contraste (se ajustó la tabla de la spec).
- **Alternativas**: componente por estado (descartada: sobreingeniería); atenuar con `opacity` (descartada por contraste).

## R7. Iconos
- **Decisión**: SVG propios en línea en un solo archivo, con `aria-hidden`; 6 glifos. La etiqueta textual siempre acompaña.
- **Motivo**: Impeccable descarta glifos Unicode/emoji como iconos; la spec prohíbe fuentes y recursos remotos.
- **Alternativa**: biblioteca de iconos (descartada: dependencia nueva sin necesidad).

## R8. Movimiento
- **Decisión**: lista cerrada (ver `docs/diseno-interfaz.md`): color de controles 120 ms, pulsación `scale(0.98)`, entrada de diálogo 180 ms; `ease-out` único; nada en navegación, filtros, menú ni carga.
- **Motivo (Emil)**: lo que se usa decenas de veces al día no se anima; `ease-in` y `transition: all` se evitan; < 300 ms.
- **No adoptado**: resortes y Motion (no hay interacción de arrastre ni necesidad).

## R9. Tablas anchas
- **Decisión**: `ScrollRegion` con foco y nombre accesible; sombras laterales solo con CSS (`background-attachment`). Las tablas se conservan como tablas (alternativa textual de los gráficos de 002).
- **Alternativa**: transformar filas en tarjetas en móvil (descartada en 007; si 006 la necesita para su lista, lo decide su plan con este contrato; no se duplica información).

## R10. Diálogo de confirmación
- **Decisión**: elemento `<dialog>` con `showModal()` (foco atrapado y Escape nativos), foco inicial en la opción segura, retorno del foco al disparador; se construye cuando 006 lo necesite.
- **Riesgo**: soporte de `<dialog>` en jsdom 25 puede ser incompleto; en ese caso las pruebas simulan `showModal`/`close` o se validan manualmente. No se agrega una biblioteca por esto.
- **Alternativa**: diálogo propio con `role="alertdialog"` y trampa de foco manual (viable; 006 puede elegirla en su plan, R19).

## R11. Validación
- **Decisión**: reutilizar Vitest + Testing Library + `vitest-axe` (instalados) y revisión manual guiada. Una prueba de contraste de pares de tokens, justificada porque jsdom/axe no calculan contraste ni leen `var()`.
- **No incorporado**: Playwright/Percy/Storybook ni capturas automáticas (sin necesidad justificada). Edge/Chrome existen para la revisión manual.
- **Alternativas**: pruebas que comparen valores CSS (descartadas: reflejan la implementación).

## R12. Estado de las skills
- Emil e Impeccable (parcial + `craft-floor.md`) y Taste (parcial) fueron leídas en línea; Taste no aplica a dashboards. Detalle y revisiones en `docs/diseno-interfaz.md`. No se instaló ninguna herramienta, hook ni paquete.

## R13. Aclaraciones y decisiones
- La spec no tiene una sección de aclaraciones aprobadas (no se ejecutó `/speckit.clarify`); D-007-1 se resuelve aquí; D-007-2 y D-007-3 se resuelven como propuestas del plan sin aprobación.
