# Quickstart: 004-analiticas-demografia

Guía de verificación para cuando 001, 002 y 003 estén implementados. Hoy `FrontAdmin/` no tiene `package.json` ni código de la SPA: los comandos son los que entreguen 001/002
(se asume `npm`, Vite y Vitest según sus planes); no se ejecutaron en este paso.

## Prerrequisitos

| Prerrequisito | Para qué | Estado (2026-10-14) |
|---|---|---|
| 001 implementado (sesión, `requestProtected`, rutas) y G-TEST resuelto | todo | pendiente |
| 002 implementado con los cambios compartidos SD-1 a SD-8 | dashboard, coordinador, tabla y barras | pendiente |
| 003 (disponibilidad por métrica, recursos, registro de secciones) | gates y composición | pendiente |
| APIAdmin (FastApi) con PostgreSQL y Redis y el conjunto de referencia cargado | pruebas reales | por preparar |
| `CORS_ALLOW_ORIGINS=http://localhost:5173` en FastApi (P1) | navegador real | no configurado |
| Un administrador activo `Admin` y otro `SUPERADMIN` | roles | por crear con la herramienta de APIAdmin |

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
