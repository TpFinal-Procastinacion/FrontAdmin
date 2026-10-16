# Feature Specification: Diseño de interfaz de FrontAdmin

**Feature Branch**: `007-diseno-interfaz` (sin rama dedicada; el trabajo se hace en `main`)

**Created**: 2026-10-16

**Status**: Draft (transversal; sin aprobación del equipo completo)

**Input**: Definir la presentación visual y la experiencia de uso del panel: estructura general, acceso, dashboard, perfil, gestión de administradores y componentes compartidos. Panel sobrio, serio, legible y consistente.

> Área C. Esta feature es **transversal**: no agrega funcionalidad, endpoints ni reglas de negocio. Define cómo se **ve y se comporta** lo que 001–006 ya especifican. Ante cualquier conflicto, prevalecen la constitución (Principios I–VIII), el contrato (`docs/contrato-apiadmin.md`) y los requisitos funcionales de 001–006 (textos, permisos, rutas y reglas de sesión incluidos).
> **Comportamiento sin conexión:** sin cambios; se hereda el Principio VI y 002 FR-040 (datos en memoria, sin persistencia). **Contratos externos:** ninguno nuevo.

## Referencias de diseño consultadas

| Referencia | ¿Leída? | Qué se tomó | Rol aquí |
|---|---|---|---|
| Emil Kowalski (`emil-design-eng`, `SKILL.md`) | Sí (instalada solo en línea; no está en el repositorio) | Criterio de frecuencia: lo que se usa muchas veces no se anima; la animación debe tener propósito; feedback inmediato en controles | Respuesta de controles y microinteracciones (FR-040 a FR-044) |
| Impeccable (`.agents/skills/impeccable/SKILL.md`) | Parcial: cabecera y principios; **no** se leyeron `reference/craft-floor.md` ni los comandos | Modo "Operate" (precisión y restricción), "el brief gana", verificar renderizado a los anchos reales | Auditoría y consistencia (FR-050, SC-006) |
| Taste Skill (`skills/taste-skill/SKILL.md`) | Parcial: cabecera y flujo inicial; sin scripts ni referencias | Su propia descripción lo declara **"Not for dashboards or app screens"** (orientado a páginas públicas) | Solo orientación de composición; se descartan sus recursos de landing (imágenes, secciones héroe, direcciones sorteadas) |

Las skills no son dependencias del frontend. No se agregan bibliotecas de UI, fuentes remotas ni librerías de animación. Las recomendaciones que contradigan este brief, la constitución o la accesibilidad se resuelven a favor de un panel sobrio y accesible.

## Revisión del frontend actual (2026-10-16)

**Implementado hoy:** login (`LoginPage`), layout con `Header` y `Nav` colapsable (<768 px), páginas 403/404/error de sesión, `AdminsComingSoonPage`, `DashboardPage` (solo título y una grilla vacía), `MetricBlock`, `BlockState`, `MetricValue`, `Alert`, `Button`, `TextField`, `PasswordField`, tokens en `src/styles/tokens.css`. Las implementaciones de 002 están **iniciadas, no terminadas**; 003 a 006 tienen specs y tareas sin ejecutar.
**Planificado, aún sin pantalla:** gráficos y selectores de 002–004, "Mi perfil" (005; el destino figura "Próximamente"), lista/formularios/confirmaciones de 006 (destino "Próximamente").

| Conservar | Unificar | Falta |
|---|---|---|
| Paleta crema / superficie blanca / texto azul oscuro; foco de 3 px; objetivos táctiles ≥44 px; error con borde grueso y prefijo "Error:"; menú colapsable bajo 768 px; `overflow-wrap` en contenido | Un solo botón (hoy `.btn` solo cubre el primario; el "Reintentar" de `BlockState` usa un `button` sin estilo); un solo patrón de mensaje de estado (hoy `<p>` sueltos en `BlockState`); espaciado (escala de 5 pasos, sin tipografía definida); Nav "(Próximamente)" | Tokens de turquesa/cian (hoy el acento es celeste `#8fd3f4`, sin uso con contraste verificado), advertencia y éxito; escala tipográfica; estilos de tabla, selector, diálogo de confirmación y aviso de desactualización; gráficos con alternativa textual; estado "bloqueado" distinto de "sin datos"; encabezado de página consistente; `prefers-reduced-motion` |

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Estructura general legible y consistente (Priority: P1)

Como administrador quiero una navegación, un encabezado y un área de contenido estables en PC y celular, para ubicarme rápido y trabajar sin distracciones.

**Why this priority**: todas las pantallas dependen de esta estructura; define el sistema compartido.

**Independent Test**: recorrer cada ruta disponible a 320, 768 y 1280 px con ambos roles y a 200 % de zoom.

**Acceptance Scenarios**:

1. **Given** un `Admin` autenticado, **When** ve la navegación, **Then** solo aparecen los destinos de su rol según 001 (sin gestión de administradores).
2. **Given** un destino todavía no implementado, **When** se muestra, **Then** es inequívocamente no activable (texto "Próximamente" de 001 FR-028, aspecto atenuado, no enfocable como enlace, `aria-disabled`) y no parece un enlace.
3. **Given** un ancho de 320 px, **When** se abre el menú, **Then** se despliega con un botón etiquetado "Menú" que expone su estado (abierto/cerrado), se opera con teclado, se cierra con Escape y devuelve el foco al botón.
4. **Given** la ruta actual, **When** se ve la navegación, **Then** el destino activo se distingue por más que el color (marca, peso o indicador) y expone `aria-current="page"`.
5. **Given** cualquier pantalla, **When** se ve el encabezado de página, **Then** hay un único `h1` y la jerarquía de títulos no salta niveles.

---

### User Story 2 - Acceso y estados de sesión claros (Priority: P1)

Como administrador quiero que el login y los avisos de sesión sean claros, para entender si puedo ingresar, por qué se cerró mi sesión y qué hacer.

**Why this priority**: es la primera pantalla y la que concentra los errores más sensibles.

**Independent Test**: ejecutar login válido, 401, 422, pérdida de red, sesión expirada y 403 con lector de pantalla y solo teclado.

**Acceptance Scenarios**:

1. **Given** el login, **When** se carga, **Then** muestra marca/título, campos usuario y contraseña con etiquetas visibles, mostrar/ocultar contraseña y una acción principal única, centrado y de ancho acotado.
2. **Given** un error de credenciales o de red, **When** aparece, **Then** el mensaje (texto de 001) se presenta en un aviso de error con icono, etiqueta textual y `role="alert"`, y el foco no se pierde.
3. **Given** una validación de campo, **When** falla, **Then** el mensaje aparece junto al campo, asociado con `aria-describedby`, y el campo expone `aria-invalid`.
4. **Given** el envío en curso, **When** se espera, **Then** la acción principal queda deshabilitada con texto de progreso y no se puede enviar dos veces.
5. **Given** sesión expirada o 401 global, **When** se vuelve al login, **Then** el aviso se distingue de un error de credenciales y del estado "sin conexión" (001 FR-014 a FR-021).
6. **Given** 403, 404 y error de sesión, **When** se muestran, **Then** usan el mismo patrón de página de estado (título, explicación, acción de salida) con los textos de 001.

---

### User Story 3 - Dashboard con datos legibles y estados distinguibles (Priority: P1)

Como administrador quiero leer métricas, filtros y gráficos con claridad y distinguir cero, sin datos, bloqueado y error.

**Why this priority**: es el uso principal del panel.

**Independent Test**: forzar cada estado en cada bloque disponible; verificar que cada uno es distinguible sin color, a 320 px y con valores extremos.

**Acceptance Scenarios**:

1. **Given** el dashboard, **When** se carga, **Then** las secciones (002, 003, 004) se presentan en orden estable con encabezado de sección, y un fallo en un bloque no altera a los demás.
2. **Given** un bloque, **When** está en cada estado de la tabla "Estados de datos", **Then** se muestra con el patrón definido en FR-020 a FR-027.
3. **Given** un valor `0` legítimo, **When** se muestra, **Then** se ve como número (`0`) y no se confunde con "Sin datos" ni con "No disponible".
4. **Given** un bloque con visualización, **When** se renderiza, **Then** usa el tipo que define su spec funcional (no se cambia por estética) y ofrece una alternativa textual o tabular de los mismos valores.
5. **Given** un filtro cambiado, **When** la consulta está pendiente, falla o es inválida, **Then** el resultado anterior (si se conserva por 002 FR-040) se marca explícitamente como "anterior" y nunca se presenta como del filtro nuevo.
6. **Given** el aviso "Última consulta" y el de sincronización cada 12 h (001), **When** se muestran, **Then** son discretos, legibles y no compiten con los datos.

---

### User Story 4 - Perfil y formularios de contraseña (Priority: P2)

Como administrador quiero ver mi perfil y cambiar email y contraseña con formularios claros que informen el resultado.

**Why this priority**: depende de que 005 esté implementado; sigue el sistema de formularios de US2.

**Independent Test**: con 005 disponible, completar cada formulario con datos válidos, inválidos, 403 de §3.4 y error de red.

**Acceptance Scenarios**:

1. **Given** "Mi perfil", **When** se muestra, **Then** presenta los datos de `GET /me` como lista de pares etiqueta–valor y los formularios en secciones separadas por encabezado.
2. **Given** los campos de contraseña, **When** se usan, **Then** cada uno tiene etiqueta, mostrar/ocultar independiente, texto de ayuda de requisitos visible y errores por campo.
3. **Given** una operación pendiente, exitosa o con resultado incierto, **When** termina, **Then** se informa con el patrón FR-026 y los textos de 005.
4. **Given** un cambio exitoso de contraseña, **When** se confirma, **Then** los campos se limpian visualmente según 005 y el foco va al mensaje de resultado.

---

### User Story 5 - Gestión de administradores clara y segura (Priority: P2)

Como SUPERADMIN quiero una lista legible y formularios y confirmaciones inequívocos, para evitar acciones destructivas por error.

**Why this priority**: depende de 006; la confirmación de eliminar es crítica.

**Independent Test**: con 006 disponible, recorrer lista, crear, editar, restablecer contraseña y eliminar a 320 px y con teclado.

**Acceptance Scenarios**:

1. **Given** la lista, **When** hay varias columnas, **Then** se muestra como tabla con encabezados, y a anchos pequeños su desplazamiento horizontal queda dentro de su contenedor, con indicio visible de que hay más contenido y contenedor enfocable por teclado.
2. **Given** el estado activo/inactivo y el rol, **When** se muestran, **Then** usan una insignia con texto (no solo color).
3. **Given** la cuenta SUPERADMIN, **When** aparece, **Then** sus acciones no editables/eliminables no se ofrecen o se muestran no disponibles con explicación (según 006), no como acciones activas.
4. **Given** eliminar o restablecer contraseña, **When** se inicia, **Then** aparece un diálogo modal con título, nombre de la cuenta afectada, consecuencia en lenguaje claro, acción destructiva diferenciada y "Cancelar" con foco inicial en la opción segura, foco atrapado, Escape cancela y el foco vuelve al disparador.
5. **Given** cualquier acción con cambios, **When** finaliza, **Then** informa éxito, error o resultado incierto con el patrón FR-026 y la lista refleja el estado confirmado, sin dar por hecho un cambio incierto.

---

### User Story 6 - Responsive y accesibilidad verificables (Priority: P1)

Como administrador que usa celular, zoom o teclado, quiero poder operar todo el panel sin barreras.

**Why this priority**: es requisito constitucional (VII) y condiciona todo lo demás.

**Independent Test**: auditoría a 320 px, 200 % de zoom, solo teclado, lector de pantalla y `prefers-reduced-motion`.

**Acceptance Scenarios**:

1. **Given** 320 px de ancho, **When** se navega cualquier pantalla disponible, **Then** no hay desplazamiento horizontal de la página.
2. **Given** zoom al 200 %, **When** se opera, **Then** no se pierde información ni controles ni se solapan elementos.
3. **Given** solo teclado, **When** se recorre, **Then** el orden de foco sigue el orden visual y el foco es siempre visible.
4. **Given** `prefers-reduced-motion: reduce`, **When** hay cualquier transición, **Then** se elimina o se reduce a un cambio sin desplazamiento ni escala.

### Edge Cases

- Etiquetas largas (nombre de app, email, username de 50+ caracteres sin espacios): se ajustan o truncan sin perder el valor completo accesible; nunca desbordan la página.
- Números grandes (≥ 1 000 000) y decimales: formato local consistente, sin truncar dígitos; el valor cabe a 320 px.
- Mensajes de error extensos: el contenedor crece; no se recortan.
- Tabla con 6 o más columnas a 320 px: desplazamiento solo dentro del contenedor.
- Varios bloques en error a la vez: cada uno conserva su propio reintento; no se apilan alertas globales.
- Texto agrandado por el usuario o fuente del sistema distinta: el diseño no depende de una métrica de fuente concreta.
- Gráfico con una sola barra, con todos los valores `0` o con etiquetas repetidas.
- Resultado incierto tras un fallo de red en una operación con cambios: no se muestra éxito.

## Requirements *(mandatory)*

### Functional Requirements

**Dirección visual y tokens**

- **FR-001**: La interfaz MUST usar fondo crema/neutro cálido, superficies claras y texto azul oscuro; turquesa/cian para acentos y acción principal; MUST NOT incluir modo oscuro en esta versión.
- **FR-002**: Colores, espaciado, radios, sombras, tamaños de texto y duraciones MUST definirse como tokens reutilizables (Constitución VII); los valores finales se fijan en `/speckit.plan`. Los componentes MUST NOT usar valores literales fuera de los tokens.
- **FR-003**: Debe existir un conjunto distinguible de colores semánticos para error, advertencia, éxito e información, cada uno con fondo, borde y texto que cumplan contraste AA, y cada estado MUST acompañarse de icono y etiqueta textual.
- **FR-004**: El turquesa/cian MUST usarse con contraste verificado: texto de ≥ 4,5:1 y bordes/iconos/controles de ≥ 3:1 contra su fondo real. El texto blanco sobre un turquesa claro MUST NOT usarse salvo que cumpla; el texto o icono turquesa sobre crema o blanco MUST NOT usarse para información si no cumple. El acento celeste actual (`#8fd3f4`) se revisa bajo este criterio.
- **FR-005**: La tipografía MUST usar la pila de fuentes del sistema (sin fuentes remotas), con una escala corta y consistente (título de página, de sección, de bloque, cuerpo, texto secundario, etiqueta), tamaño base ≥ 16 px y títulos moderados (sin títulos gigantes). Las cifras de métricas MUST usar cifras tabulares y jerarquía clara frente a su etiqueta.
- **FR-006**: El espaciado MUST seguir una escala regular; bordes y sombras MUST ser discretos; la densidad MUST ser moderada, adecuada para datos.
- **FR-007**: Se MUST usar un único conjunto de iconos coherente (mismo estilo y trazo), servido localmente, siempre con etiqueta textual cuando el significado no sea universal; los iconos decorativos MUST ocultarse a tecnologías de asistencia.
- **FR-008**: La interfaz MUST NOT usar efectos de vidrio, degradados decorativos, animación continua ni tarjetas que solo envuelvan otro contenedor; las superficies elevadas MUST reservarse a agrupar contenido con función (bloque de métrica, formulario, tabla, diálogo).

**Estructura general**

- **FR-010**: Toda pantalla autenticada MUST usar la misma estructura: navegación, encabezado (identidad del usuario, rol y cierre de sesión conforme a 001) y área de contenido con ancho máximo legible, `main` único y enlace "Saltar al contenido" visible al recibir foco.
- **FR-011**: La navegación MUST mostrar solo los destinos y rutas definidos por 001–006 y por el rol. Un destino no implementado o bloqueado MUST aparecer únicamente según 001 FR-028 y MUST NOT parecer activo. Esta feature no agrega destinos.
- **FR-012**: La navegación lateral (≥ 768 px) y el menú desplegable (< 768 px) MUST compartir ítems, orden, etiquetas y estados; el menú móvil MUST cumplir US1.3.
- **FR-013**: Cada pantalla MUST abrir con un encabezado de página (un `h1`, descripción breve opcional) y MUST mantener la misma posición y estilo de acciones principales entre pantallas.

**Estados de datos (presentación compartida)**

| Estado | Qué comunica | Presentación requerida |
|---|---|---|
| Carga | Consulta en curso | Indicador textual ("Consultando…") con espacio reservado que evita saltos de diseño; `role="status"` |
| Datos disponibles | Resultado correcto | Valor/gráfico y hora de consulta |
| Valor cero | Resultado legítimo `0` | Número `0` con su unidad, sin marcador de estado |
| Sin datos | Consulta correcta sin resultados (`null`/vacío) | Mensaje neutro con icono informativo y texto de la spec correspondiente |
| No disponible | Funcionalidad bloqueada por pendiente externo | Mensaje distinto de "Sin datos", con candado/icono y etiqueta "No disponible por ahora"; sin valores, sin controles activos, sin consulta |
| Error | Falló la consulta | Aviso de error con icono, mensaje comprensible y botón "Reintentar" |
| Desactualizado | Datos de consulta anterior tras fallo | Datos visibles con banda de advertencia, fecha y hora originales y "Reintentar" |
| Resultado de filtro anterior | Filtro pendiente o inválido con dato previo | Datos sobre fondo diferenciado (sin reducir el contraste del texto) y etiquetados "Resultado anterior"; nunca como el filtro actual |

- **FR-020**: Cada estado de la tabla MUST ser distinguible de los demás sin depender del color (icono + texto + estructura).
- **FR-021**: El cero, "Sin datos", "No disponible" y "Error" MUST NOT compartir la misma presentación.
- **FR-022**: Los textos de cada estado MUST ser los definidos por 001–006; esta feature no los reescribe.
- **FR-023**: Los bloques MUST reservar su espacio de contenido durante la carga para minimizar saltos de diseño.
- **FR-024**: Los datos conservados MUST mostrar siempre la fecha y hora de su consulta original (Principio VI) y MUST NOT confundirse con datos vigentes.
- **FR-025**: Los estados "No disponible" MUST ocultar o deshabilitar de forma explícita los selectores del bloque, con el motivo en texto.
- **FR-026**: Las operaciones con cambios MUST presentar: *pendiente* (control deshabilitado y texto de progreso), *éxito* (aviso de éxito con icono y texto), *error* (aviso de error y acción de reintento o corrección) y *resultado incierto* (aviso de advertencia que indica que no se pudo confirmar y cómo verificar), asociados a la acción y anunciados por `role="status"` o `role="alert"` según gravedad.
- **FR-027**: Los avisos MUST ubicarse junto a la acción o el bloque al que pertenecen; los avisos globales se reservan para la sesión.

**Dashboard y visualizaciones**

- **FR-030**: Cada métrica MUST presentarse en el tipo definido por su spec (número, serie, barras, distribución, etc.). Esta feature MUST NOT reemplazarlo por otro tipo por estética.
- **FR-031**: Cada gráfico MUST incluir título que diga qué mide y su unidad, etiquetas legibles, valores visibles o accesibles, una alternativa textual o tabular equivalente y significado que no dependa solo del color (etiquetas, patrón o valor directo).
- **FR-032**: Los gráficos MUST adaptarse a 320 px; si no caben, MUST desplazarse solo dentro de su contenedor o cambiar a una representación equivalente.
- **FR-033**: Los selectores y filtros MUST tener etiqueta visible, mostrar su valor actual y estar agrupados junto al bloque que afectan; los controles inválidos o pendientes MUST mostrar su motivo.
- **FR-034**: Las cifras grandes MUST usar el formato local de 002–004 sin truncar; las etiquetas largas MUST ajustarse sin desbordar.

**Formularios, tablas y confirmaciones**

- **FR-035**: Todo campo MUST tener etiqueta visible persistente (no solo `placeholder`), ayuda opcional y error asociado al campo; el error MUST indicar qué corregir; el foco MUST ir al primer campo con error tras un envío fallido.
- **FR-036**: Los campos de contraseña MUST ofrecer mostrar/ocultar con etiqueta accesible y estado anunciado.
- **FR-037**: Las tablas MUST usar encabezados semánticos, alineación coherente (texto a la izquierda, números a la derecha), contenedor con desplazamiento propio y enfocable cuando hacen falta, y una leyenda o título que las identifique. La página MUST NOT desplazarse horizontalmente.
- **FR-038**: Las acciones destructivas o irreversibles MUST usar un diálogo modal de confirmación (US5.4), con la acción destructiva diferenciada por etiqueta y estilo, nunca solo por color.
- **FR-039**: Las acciones MUST tener jerarquía clara: una acción primaria por vista o formulario; secundarias de menor énfasis; destructivas diferenciadas.

**Respuesta de controles y movimiento**

- **FR-040**: Todo control interactivo MUST tener estados visibles y distintos: reposo, hover, foco, activo/presionado, deshabilitado, y cuando corresponda, cargando.
- **FR-041**: Las transiciones MUST ser breves (≤ 200 ms para controles; ≤ 250 ms para paneles y diálogos), limitadas a propiedades que no provoquen reflujo (opacidad, transformación, color) y no deben retrasar ni bloquear la acción.
- **FR-042**: Las acciones iniciadas por teclado y las de uso muy frecuente (navegación, cambio de filtro) MUST NOT animarse más allá del cambio de estado inmediato.
- **FR-043**: Con `prefers-reduced-motion: reduce`, las transiciones de movimiento (desplazamiento, escala) MUST eliminarse y MUST NOT haber animación de carga que no sea esencial.
- **FR-044**: MUST NOT existir movimiento continuo, salvo un indicador de progreso esencial que respete FR-043.

**Accesibilidad y responsive**

- **FR-045**: El contraste MUST cumplir WCAG 2.2 AA: texto ≥ 4,5:1 (≥ 3:1 si es grande), componentes e indicadores de estado ≥ 3:1, también en estados hover, foco y deshabilitado cuando transmiten información.
- **FR-046**: El foco MUST ser siempre visible, con indicador de ≥ 2 px y contraste ≥ 3:1 con su entorno, sin quedar oculto por encabezados fijos.
- **FR-047**: Los objetivos táctiles/clic MUST medir ≥ 24 × 24 px (mínimo AA) y el panel mantiene ≥ 44 px en controles principales y en móvil.
- **FR-048**: El panel MUST usarse de 320 px a escritorio sin desplazamiento horizontal de la página, y MUST permanecer completo y operable al 200 % de zoom y con texto ampliado.
- **FR-049**: Los cambios de estado dinámicos (carga, éxito, error, desactualizado) MUST anunciarse a tecnologías de asistencia sin mover el foco innecesariamente; los idiomas y textos MUST estar en español.

**Auditoría y consistencia**

- **FR-050**: La especificación de cada pantalla de 001–006 MUST poder auditarse contra este documento mediante la lista de verificación de `checklists/`; las discrepancias se registran como hallazgos con pantalla, requisito y severidad.

### Key Entities

- **Token de diseño**: valor con nombre (color, espacio, tamaño, radio, sombra, duración) reutilizado por todos los componentes.
- **Estado de datos**: situación visible de un bloque o formulario (tabla de FR-020 a FR-027).
- **Componente compartido**: pieza reutilizable (botón, campo, aviso, bloque de métrica, tabla, diálogo, insignia, página de estado).
- **Hallazgo de auditoría**: observación de una pantalla frente a esta spec, con requisito, severidad y estado.

## Dependencias por feature

| Feature | Qué aporta 007 | Condición |
|---|---|---|
| 001 | Layout, navegación, login, páginas 403/404/error, avisos de sesión, "Última consulta", "Próximamente" | Textos, rutas y reglas de sesión de 001 no cambian |
| 002 | Bloques, selectores, gráficos (barras/lista/número) y estados; A3 y A10 se presentan "No disponible" mientras estén bloqueadas | Implementación de 002 parcial; se aplica a medida que avanza |
| 003 | Presentación por métrica, con "No disponible por ahora" distinto de "Sin datos" | Specs sin implementar; bloqueos P3/P4/D2/D3 vigentes |
| 004 | Edad promedio, género, país y marca con los mismos estados; A9 y A14 bloqueados | Specs sin implementar; P5/P10 vigentes |
| 005 | Pantalla "Mi perfil" y formularios (US4) | Aplica cuando 005 esté implementada; hoy el destino es "Próximamente" |
| 006 | Tabla, formularios y diálogos (US5) | Aplica cuando 006 esté implementada; hoy el destino es "Próximamente" |

**Hallazgo sobre la constitución (sin enmienda propuesta):** el Principio VII menciona "tarjetas redondeadas" y acentos "celestes/turquesas". Este brief pide evitar tarjetas innecesarias y usar turquesa con contraste. No es una contradicción: se interpretan como bordes suaves en superficies con función (FR-008) y se valida el contraste de los acentos (FR-004). No se requiere enmienda.

## Alcance excluido

- Cambios de requisitos de negocio, contratos, permisos, rutas, textos funcionales o reglas de sesión de 001–006.
- Modo oscuro; temas personalizables; internacionalización a otros idiomas.
- Bibliotecas de UI, fuentes remotas, librerías de animación, iconos remotos.
- Animaciones elaboradas, ilustraciones, imágenes decorativas, vidrio, degradados decorativos.
- Nuevas pantallas o funcionalidades (incluida la implementación de 005/006 o de bloques bloqueados).
- Organización técnica, valores finales de tokens y estrategia de implementación/validación visual: se definen en `/speckit.plan`.
- Modificación de la constitución.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En las pantallas disponibles, 0 desbordes horizontales de página a 320, 375, 768 y 1280 px, y a 200 % de zoom.
- **SC-002**: 100 % de las combinaciones de texto/fondo y de componentes/estados auditadas cumplen WCAG 2.2 AA (4,5:1 texto, 3:1 componentes).
- **SC-003**: Las 8 situaciones de la tabla de estados son distinguibles entre sí por una persona con una captura en escala de grises (sin color) en el 100 % de los casos probados.
- **SC-004**: El 100 % de las acciones principales de cada pantalla disponible se completa solo con teclado, con foco siempre visible.
- **SC-005**: Un administrador nuevo encuentra el dashboard, su perfil (cuando exista) y cierra sesión en menos de 30 segundos sin ayuda, en PC y celular.
- **SC-006**: La auditoría de consistencia (checklist de `checklists/`) no tiene hallazgos abiertos de severidad alta antes de dar por cerrada la presentación de una pantalla.
- **SC-007**: Ninguna transición supera 250 ms y, con movimiento reducido, no queda ninguna animación de desplazamiento ni escala.
- **SC-008**: No se introduce ninguna dependencia nueva de UI, fuentes remotas ni animación.

## Assumptions

- Las specs 001–006 siguen vigentes; 007 se aplica a lo ya implementado y a lo que se implemente después.
- El idioma es español (rioplatense en textos ya definidos); no se traduce.
- Se usan fuentes del sistema; no se requiere una identidad de marca oficial más allá de los tokens acordados (Constitución VII: valores sin carácter de código de marca).
- Navegadores modernos con soporte de `prefers-reduced-motion` y `:focus-visible`.
- La validación visual real (navegador, lector de pantalla) se planifica en `/speckit.plan`; `001/manual-checks.md` sigue pendiente.

## Decisiones pendientes

- **D-007-1**: ~~Valores finales de turquesa/cian~~ — **propuesta resuelta en el plan** (`docs/diseno-interfaz.md`, contraste verificado); sin aprobación de diseño.
- **D-007-2**: Representación de la insignia de "SUPERADMIN" y de cuentas inactivas: el plan propone texto + borde (sin aprobación); se alinea con 006 al implementarse.
- **D-007-3**: Aviso de desactualización: el plan adopta la nota por bloque (sin aprobación).
