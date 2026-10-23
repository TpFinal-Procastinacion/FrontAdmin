# Quickstart: 004-analiticas-demografia

Guía de verificación. 001/002/003 están implementados en `FrontAdmin/`; esta feature añade el módulo propio
`src/analytics/demographics/` + `src/components/analytics/demographics/`, sin modificar los archivos de 002/003.

## Estado de implementación (2026-10-23, /speckit.implement)

**Entregado (ejecutado con mocks, verificado con Node.js portátil — ver nota abajo)**:
- DD1 (edad promedio) y DD2 (género) operativos end-to-end: adapters, store, hook, componentes, sección montada en
  `DashboardPage.tsx` junto a "Actividad y uso" (002) y "Tareas y competencias" (003), con un único botón "Actualizar"
  combinado (`refreshAll` en `DashboardPage` llama a los tres stores).
- DD3 (país) y DD4 (marca) `disabled` por defecto, con los mensajes exactos del contrato; **cero solicitudes** a
  `/country` ni `/devices` (verificado por el guardia "solicitud inesperada sin handler MSW" en `tests/setup.integration.ts`:
  no se registró handler para esos endpoints, así que cualquier llamada hubiera hecho fallar la suite).
- Tests: 7 archivos unit (`demo-availability`, `demo-adapters-common`, `demo-adapter-age`, `demo-labels-gender`,
  `demo-percent`, `demo-adapter-distribution`, `demo-formatters`) + 2 archivos integration (`demo-age-block`,
  `demo-gender-block`) con MSW (`tests/msw/demographics-handlers.ts`). `analytics-a11y.test.tsx` se actualizó para
  contemplar las nuevas regiones (17 en total: 5 de 002 + 7 de 003 + 5 de 004) y sigue sin violaciones de axe.
- `npm run typecheck`, `npm run lint` y `npm test` (311 tests, 39 archivos) pasan limpios tras la integración.

**Simplificaciones conocidas respecto a tasks.md** (documentadas para no confundir "tarea escrita" con "implementación
verificada", como exige la regla del propio tasks.md):
1. No se crearon archivos separados `adapters.ts`/`filters.ts`/`query-keys.ts`/`reducer.ts` ampliando los de 002 (SD-2,
   SD-3, SD-5, SD-6, SD-7, SD-8): se optó por un módulo autocontenido (`src/analytics/demographics/*`), igual que se
   hizo con 003, para no tocar código compartido. Las reglas de validación/formato equivalentes sí existen, solo que en
   archivos propios (`adapters/common.ts`, `percent.ts`, `formatters.ts`).
2. DD3/DD4 no tienen `CountrySelect`, `labelFor`/`sortCountries` de país, ni adapters de país/marca: siguen el camino
   "entrega parcial" de T042–T044/T062–T065 (bloqueadas, sin consulta), tal como indica tasks.md. Las tareas
   CONDICIONADAS (T045–T055, T066–T072) no se ejecutaron porque P10 y P5 siguen abiertos.
3. No se crearon `tests/integration-real/*.real.test.ts` (T031, T041, T065): no hay entorno con APIAdmin real
   disponible en este sandbox. Si se dispone de uno, agregar esas pruebas y registrar el resultado en §B.
4. No se escribió un test de integridad estática dedicado (T077) ni se tocó `contracts/shared-changes.md` (T078):
   no hay cambios compartidos que marcar como aplicados, dado el punto 1.

**Nota de entorno**: este sandbox no tenía Node.js/npm instalados ni acceso a sudo/apt/snap/docker. Se resolvió
descargando un Node.js v20.18.1 portátil desde nodejs.org a `~/.local/node` (sin sudo). Para reproducir:
`export PATH="$HOME/.local/node/bin:$PATH"` antes de cualquier comando `npm`/`node` en una terminal nueva.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-23) |
|---|---|---|
| 001 implementado (sesión, `requestProtected`, rutas) y G-TEST resuelto | todo | hecho |
| 002 implementado con los cambios compartidos SD-1 a SD-8 | dashboard, coordinador, tabla y barras | hecho (no se amplió; módulo propio, ver nota arriba) |
| 003 (disponibilidad por métrica, recursos, registro de secciones) | gates y composición | hecho |
| APIAdmin (FastApi) con PostgreSQL y Redis y el conjunto de referencia cargado | pruebas reales | no disponible en este sandbox |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi (P1) | navegador real | configurado como `*` no bloqueante (ver APIAdmin/FastApi) |
| Un administrador activo `Admin` y otro `SUPERADMIN` | roles | no disponible en este sandbox |

**Conjunto de referencia (simulado o cargado en la base de prueba)**: 10 usuarios sincronizados; edades 18, 20, 22, 26, 28, 30 (cuatro sin edad) → promedio 24,0; género Hombre 4,
Mujer 3, No binario 1, sin dato 2; país Argentina 5, Chile 2, sin dato 3.

## Escenarios

### A. Con API simulada (MSW; sin backend)

1. **Edad** (spec US1): `24.0`; `"24.0000000000000000"`; `null` → "Sin datos…"; `-3`, `150`, `"abc"`, `NaN`, `true`, objeto y clave ausente → error, nunca 0 ni "Sin datos".
2. **Género** (US2): referencia con rótulos y orden; etiqueta desconocida tal como llega; categoría ausente sin fila en cero; `labels: []`; porcentajes que suman 99,99 (válido);
   `labels`/`values` de distinta longitud, conteo `-1`/`1.5`/`"2"`, porcentaje `101`/`"20"`/ausente, y porcentajes incoherentes (±0,01) → error sin barras parciales.
3. **Porcentaje redondeado** (spec FR-037): género con cantidad 1 y `0` → "Menos de 0,01 %"; cantidad 0 → "0 %"; país (`unconfirmed`) con cantidad 1 y `0` → "0 %"; sin inventar umbral.
4. **Bloqueo** (US3.1–4, US5): con DD3 y DD4 `disabled`, **cero** solicitudes a `/country` y `/devices` al montar, con "Actualizar" y con intento de "Reintentar"; mensajes exactos; sin selector,
   "0", "Sin datos", "Reintentar" ni "Última consulta"; edad y género funcionan; `/devices` con modelos no se agrupa ni se muestra como marca.
5. **País (solo con registro inyectado en el test; no certifica P10)**: distribución con "No informado" al final y fuera del selector (nota visible); Chile → `[2]`/`[20]` → "20 % del total"; `?country=Peru` →
   `labels: []` → "Sin usuarios en Peru" y "0 usuarios — 0 %"; fila ajena, más de una fila, `percentages` ausente o fuera de [0, 100] → error; "Argentina"/"argentina" como filas separadas; etiqueta vacía → "Sin nombre".
6. **20 cambios rápidos de país** con respuestas desordenadas: gana el último (SC-006); las respuestas de otras keys no alimentan la memoria; volver a una key con éxito la muestra sin reconsultar.
7. **Aislamiento**: un bloque falla (5xx) y los demás de las tres secciones siguen; "Reintentar" repite solo ese bloque; en país, global y tarjeta se reintentan por separado (SC-007).
8. **Resultados conservados**: red/5xx con éxito previo de la misma key → aviso y hora original; inválida o 4xx → solo error; país sin éxito previo → solo error.
9. **Sesión**: logout, expiración, 401 vigente y cambio de administrador durante una consulta → nada visible ni restaurado, país seleccionado vacío; 401 de generación vieja no cierra una sesión nueva; sin escrituras en `localStorage`/`sessionStorage`/IndexedDB (SC-008).
10. **Textos**: búsqueda automatizada de términos internos (APIAdmin, ETL, endpoint, Redis, Firestore, caché, TTL, `avg_age`, `labels`, `percentages`) y de acciones de edición (SC-011).

### B. Contra APIAdmin real (marcadas como integración; no corren sin entorno)

1. Desde `http://localhost:5173`, abrir el dashboard: las llamadas a `/age/average` y `/gender` resuelven sin error de CORS (P1). Verificar que el cliente envía `country` codificado sin alterarlo (p. ej., "São Tomé", "Côte d'Ivoire", espacios).
2. **Edad**: primera llamada (número) y segunda (texto desde caché) muestran el mismo valor; base sin edades → `null`.
3. **Género**: comparar con la base (Hombre 4, Mujer 3, No binario 1, sin dato 2; 40/30/10/20 %).
4. **Contrato**: `/devices` no contiene campo de marca (guardia de contrato; no habilita DD4).
5. **Población**: registrar si existen usuarios descartados por edad inválida en el origen (P11), sin afirmar que la población sea completa.

### C. Evidencia de habilitación (cuando se cierre cada gate)

- **DD3 (P10)**: ejecutar la **matriz de colisión** de `contracts/analytics-api.md` (Argentina/argentina, Global/global, `?country=` vacío, global↔filtrada intercaladas, dos clientes) con caché fría y caliente;
  verificar Chile = 20 % del total global y país sin usuarios. Adjuntar salida y revisión de contrato §13. Solo entonces cambiar `availability`.
- **DD4 (P5)**: contrato publicado (campo de marca, endpoint, respuesta, conteo por usuario, ausente) y prueba real con datos cargados desde el origen; luego registrar el recurso y el adapter y cambiar `availability`.
- **DD1/DD2**: evidencia de `contracts/analytics-api.md` §"Condiciones de habilitación" antes de fijar su `reviewRef`.

### D. Manual de accesibilidad y diseño

Teclado completo, foco visible, lector de pantalla en las tablas, 320 / 768 / 1280 px sin desplazamiento horizontal de página (la tabla de países desplaza solo su contenedor), textos sin nombres internos.

## Qué no es evidencia

Una prueba con mocks para un gate; un valor numérico presente; una respuesta de forma válida; la validación de etiqueta o de coherencia de `/country`; un `/devices` con modelos; `0`; o cambios locales de P1/P10/P11 sin ejecución y sin revisión.
