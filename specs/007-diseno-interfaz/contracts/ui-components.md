# Contrato de presentación: componentes y pantallas

Contrato de **presentación** (no de red). Qué debe ver y poder hacer el usuario; los textos y reglas vienen de 001–006. Valores: [`docs/diseno-interfaz.md`](../../../docs/diseno-interfaz.md). Estados: [data-model.md](../data-model.md).

## 1. Componentes compartidos

| Componente | Estado hoy | Contrato |
|---|---|---|
| `Button` (`form/`) | Existe; solo primario | `variant`: `primary` (defecto, acento), `secondary` (borde de control), `danger` (rojo, solo acciones destructivas). `busy` deshabilita y expone `aria-busy`. Estados: reposo, hover, foco, presionado, deshabilitado. Una acción primaria por vista. Alto ≥ 44 px |
| `TextField`, `PasswordField` (`form/`) | Existen | API actual intacta; agrega `hint` opcional. Etiqueta siempre visible; borde `--color-border-control`; error: borde 2 px + icono + `Error: …` en el DOM, vinculado por `aria-describedby`; la ayuda también se vincula |
| `Alert` (`form/`) | Existe (`error`/`info`) | `kind`: `error · warning · success · info`; icono + etiqueta en el DOM (no con `::before`); `action` opcional. Roles: `error` y `warning` con `alert`; `success` e `info` con `status` |
| Aviso de estado de bloque | — | `BlockState` mapea cada estado de data-model a `Alert` (o variantes `neutral`/`locked`); el candado y el fondo hundido distinguen "No disponible" |
| `PageHeader` (`ui/`) | Falta | Un `h1`, descripción opcional (≤ 65ch), zona de acciones a la derecha en ≥ 40rem y debajo en pantallas estrechas |
| `StatePage` (`ui/`) | Falta | Título, explicación, acción de salida; lo usan 403, 404, error de sesión y "Próximamente" |
| `Badge` (`ui/`) | Falta | Texto + borde; sin significado solo por color. Se crea al implementar 006 |
| `ScrollRegion` (`ui/`) | Falta | Contenedor de tabla: `role="region"`, `aria-label`, `tabIndex=0`, `overflow-x: auto`, sombras laterales con CSS, foco visible |
| `Icon` (`ui/`) | Falta | SVG en línea, `aria-hidden`, glifos: info, advertencia, error, éxito, candado, menú |
| `Dialog` (`ui/`) | Falta (se crea en 006) | `<dialog>` modal: título, cuenta afectada, consecuencia, botón destructivo `danger` + "Cancelar" (foco inicial), Escape cancela, el foco vuelve al disparador; entrada de 180 ms (sin movimiento con `prefers-reduced-motion`) |
| Selectores | Estilos en `ActivePeriodFilter.module.css` | Mismo borde, alto y foco que `TextField`; etiqueta visible |
| Enlace "Saltar al contenido" | Falta | Primer elemento enfocable de `AppLayout`; apunta a `main#contenido` |

## 2. Pantallas

### 2.1 Layout (001; aplicable ya)
Cabecera clara: botón "Menú" (< 48rem), título "Panel de administración", usuario · rol (envuelve sin desbordar) y "Cerrar sesión" (`secondary`). Navegación: destino activo con fondo `accent-soft`, peso 600 y `aria-current="page"`; destino no disponible atenuado con el texto único `X (Próximamente)`, sin enlace. Contenido: `main#contenido` (único), ancho ≤ `--content-max`, margen `--space-3`/`--space-4`. Textos y rutas de 001 intactos.

### 2.2 Login y sesión (001; aplicable ya)
Columna centrada de ancho ≤ 26rem; `h1` "Ingresar al panel"; avisos arriba del formulario (`Alert`: expiración/cierre = `info`, errores = `error`); campos con etiqueta; mostrar/ocultar contraseña como botón `secondary` de texto; acción primaria única con texto de progreso. 403/404/error de sesión con `StatePage`.

### 2.3 Dashboard (002–004; estilos tras la entrega de 002)
Encabezado de página, secciones con `h2` (Actividad y uso, y las de 003/004 cuando existan) y bloques con `h3`. Bloque = superficie blanca, borde `--color-border`, sin sombra, sin tarjetas anidadas: título, aclaración, filtro, estado/contenido, "Última consulta". Cifra con `--text-metric`, `tabular-nums`, unidad al lado en `--text-base`. Gráficos de barras: relleno `--color-accent`, valor siempre visible, tabla equivalente debajo en `ScrollRegion`. Bloques bloqueados: `locked` con la explicación; selectores deshabilitados y asociados a ella. Aviso de 12 h: texto secundario bajo el encabezado de página. Desactualizado: nota por bloque (`warning`) con fecha y hora originales.

### 2.4 Perfil (005; contrato, sin implementar)
`PageHeader` "Mi perfil"; datos de `GET /me` como lista de pares; secciones "Email" y "Cambiar contraseña" separadas por `h2`, cada una con su formulario (una columna, ≤ 32rem), un único botón primario y resultado en `Alert` junto a la acción. Tres campos de contraseña con mostrar/ocultar independiente y requisitos como ayuda visible.

### 2.5 Gestión de administradores (006; contrato, sin implementar)
`PageHeader` con acción "Crear administrador" (primaria). Lista como tabla en `ScrollRegion` (columnas según 006); rol y estado con `Badge`; la cuenta SUPERADMIN sin acciones (o con motivo, según 006). Formularios como 2.4. "Restablecer contraseña" (secundaria) y "Eliminar" (`danger`) abren `Dialog` con la cuenta nombrada. Resultado incierto: `warning` con la acción "Comprobar" que defina 006. Las tarjetas por cuenta de 006 (`AccountCard`) solo se admiten si presentan la misma información que la tabla.

## 3. Reglas transversales

1. Ningún estado usa solo color: icono + etiqueta + estructura.
2. Cero, sin datos, no disponible y error nunca comparten presentación.
3. Los textos funcionales no se modifican; solo su contenedor.
4. Sin `opacity` para atenuar texto informativo; el texto deshabilitado usa tokens con contraste.
5. Sin `style={{…}}` con valores de diseño (excepto el ancho proporcional de barras, que es geometría de datos).
6. Sin `transition: all`; solo las transiciones de `docs/diseno-interfaz.md`.
7. Sin `border-left`/`border-right` gruesos de color ni tarjetas anidadas.

## 4. Trazabilidad

| Sección | Requisitos de la spec | Validación (quickstart) |
|---|---|---|
| 1 | FR-003, FR-007, FR-035–FR-040 | V-1, V-3, V-5 |
| 2.1 | FR-010–FR-013 | V-4, V-5 |
| 2.2 | US2, FR-035, FR-036 | V-2, V-3 |
| 2.3 | FR-020–FR-034 | V-6 |
| 2.4 | US4 | V-7 (pendiente de 005) |
| 2.5 | US5, FR-037, FR-038 | V-7 (pendiente de 006) |
