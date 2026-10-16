# Quickstart: validar la interfaz (007)

Guía de validación reproducible. No contiene código de implementación. **Estado: ninguna verificación visual se ha ejecutado**; todas las filas de la matriz están pendientes.

## Preparación

El Node del proyecto está en `.tools/` (fuera del PATH). En PowerShell, desde la raíz:

```powershell
$env:PATH="$PWD\.tools\node-v24.14.0-win-x64;$env:PATH"
npm run lint; npm run typecheck; npm test; npm run build
```

Línea base (2026-10-16): `lint` y `test` (226) pasan; `typecheck`/`build` fallan por 002 (`adaptTopApps`). Si siguen fallando, el cambio de 007 se valida con `lint` y `test`, y se informa la causa; no se corrige en 007.

Para la revisión manual: `npm run dev` y abrir la URL indicada en Edge o Chrome. Se necesita la variable de API de `.env.example`. Sin API real, usar datos de prueba identificados (MSW de `tests/msw/`) **solo en desarrollo**; no incorporarlos al flujo de producción. Si no hay navegador utilizable, dejar las filas como "pendiente".

## Matriz (pantallas × estados × tamaños)

Tamaños: **320**, **768**, **1440** px y **zoom 200 %** a 1280 px (≈ 640 px). Roles: `Admin` y `SUPERADMIN`.

| Id | Pantalla | Estados / casos | Dependencia | Resultado |
|---|---|---|---|---|
| V-1 | Componentes (login) | reposo, hover, foco, presionado, deshabilitado, `busy` | 001 | Pendiente |
| V-2 | Login | normal, validación por campo, 401, 422, red, sesión expirada, aviso de cierre | 001 | Pendiente |
| V-3 | Formularios | etiqueta, error asociado, foco al primer error, mostrar/ocultar | 001 | Pendiente |
| V-4 | Layout y navegación | `Admin` y `SUPERADMIN`, menú móvil (abrir, Escape, navegar, foco), "Próximamente", activo, 403, 404, error de sesión, usuario con username de 50+ caracteres | 001 | Pendiente |
| V-5 | Contraste y foco | todos los pares de `docs/diseno-interfaz.md`; foco visible en cada control | 001 | Pendiente |
| V-6 | Dashboard | carga, valor, `0`, sin datos, serie vacía, no disponible (M3/M5), error, desactualizado, filtro inválido/pendiente con y sin resultado previo, etiquetas largas, cifras ≥ 1 000 000, tabla ancha | 002 cerrada | Pendiente (bloqueada) |
| V-7 | Perfil y gestión de admins | formularios, tabla, diálogo de eliminar y restablecer, resultado incierto | 005 / 006 implementadas | Pendiente (bloqueada) |
| V-8 | Regresión funcional | acceso por rol, redirección a login, expiración, logout, acciones principales | 001 | Pendiente |

## Pasos por revisión (por cada fila y tamaño)

1. **Desbordamiento**: no hay barra de desplazamiento horizontal de página; si una tabla se desplaza, ocurre solo en su contenedor y hay indicio visible.
2. **Teclado**: recorrer con Tab/Mayús+Tab; el foco es visible y sigue el orden visual; el enlace "Saltar al contenido" funciona; Escape cierra el menú y los diálogos y devuelve el foco.
3. **Zoom 200 %** y texto ampliado: nada se solapa ni se pierde.
4. **Estados sin color**: ver la pantalla en escala de grises (filtro del navegador o del sistema) y distinguir los 8 estados por icono y texto.
5. **Contraste**: comprobar con las herramientas del navegador los pares de `docs/diseno-interfaz.md`.
6. **Movimiento**: activar "reducir movimiento" en el sistema; no debe quedar desplazamiento ni escala.
7. **Contenido largo**: etiquetas largas, números grandes y mensajes extensos envuelven sin cortarse.
8. **Lector de pantalla** (NVDA o Narrator) en login y en un bloque con error: etiquetas, errores asociados y anuncio de estados.

## Automatizadas (complementan, no demuestran conformidad completa)

| Qué | Dónde | Cuándo |
|---|---|---|
| Un `main`, enlace de salto, `aria-current`, "Próximamente" sin enlace, foco del menú, errores asociados, etiquetas, estados por texto y rol | `tests/integration/{a11y,nav-roles,login}.test.tsx` y pruebas de `BlockState` | G2–G4 |
| Pares de tokens ≥ umbral AA (jsdom/axe no calculan contraste) | `tests/unit/token-contrast.test.ts` | G1 |
| `lint`, `typecheck`, `test`, `build` | scripts de `package.json` | Tras cada grupo |

No se agregan pruebas de valores CSS, E2E ni capturas.

## Criterios de salida

SC-001–SC-008 de la spec con evidencia; ninguna fila de V-1–V-8 aplicable queda pendiente; hallazgos registrados con pantalla, requisito y severidad en `checklists/requirements.md` (sección "Auditoría visual"). Las filas bloqueadas (V-6, V-7) se cierran cuando exista la pantalla; mientras tanto **no** se marcan como completadas.
