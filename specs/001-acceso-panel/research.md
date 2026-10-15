# Research: 001-acceso-panel

## R1. Build: Vite
- **Decisión**: Vite 5 + `@vitejs/plugin-react`.
- **Razón**: estándar actual para SPA React+TS, dev server en 5173 (origen que P1 debe admitir en FastApi; hoy pendiente, ver plan), integra Vitest.
- **Alternativas**: CRA (abandonado), Next.js (SSR innecesario; agrega servidor), Webpack manual (costo de configuración).

## R2. Router: React Router 6
- **Decisión**: `createBrowserRouter` con rutas anidadas y guards como componentes.
- **Razón**: guards declarativos, `replace` en navegación, `MemoryRouter` para tests.
- **Alternativas**: TanStack Router (más tipado, más curva), router propio (reinventar historial).

## R3. Estilos: CSS + custom properties + CSS Modules
- **Decisión**: tokens en `tokens.css`, CSS Modules por componente.
- **Razón**: sin dependencias, tokens crema/azul oscuro/celeste centralizados, aislamiento de clases.
- **Alternativas**: Tailwind (dependencia y build extra), MUI/Chakra (peso y estilo ajeno a la identidad), styled-components (runtime).

## R4. Estado de sesión: Context + `useReducer`
- **Decisión**: reducer puro (`session/machine.ts`) expuesto por `SessionProvider`.
- **Razón**: 6 estados y pocos eventos; testeable sin React.
- **Alternativas**: Redux/Zustand (exceso para un único store), XState (potente pero dependencia y curva no justificadas en v1).

## R5. Testing
- **Decisión**: Vitest + RTL + user-event + MSW + vitest-axe. Integración real manual vía `quickstart.md`.
- **Razón**: Vitest comparte config con Vite; MSW simula 401/404/422/5xx/red sin tocar APIAdmin; axe cubre a11y automatizable.
- **Alternativas**: Jest (config duplicada), Playwright (diferido: los casos de pestañas dependen del navegador y se validan manualmente en v1; se reconsidera si crecen los flujos E2E — exige justificación por Principio VIII).
- **Necesidad por herramienta**: Vitest (runner compartido con Vite), RTL + user-event (pruebas por rol y teclado), MSW (simular 401/403/404/422/5xx/red sin tocar APIAdmin), vitest-axe (a11y automatizable de FR-031).
- **Confirmación (2026-10-13)**: el solicitante del módulo aceptó estas cuatro herramientas con las necesidades anteriores. No se agregan otros frameworks.
- **Autorización expresa (2026-10-15)**: el solicitante del proyecto autorizó expresamente incorporar y usar `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `@testing-library/jest-dom`, `msw` y `vitest-axe`, con las necesidades documentadas arriba. Esto resuelve el bloqueo de instalación G-TEST **para este trabajo**. Es una autorización del solicitante, **no** el registro formal de validación del responsable del área C que menciona el Principio VIII, ni una validación de todo el equipo; ese registro formal sigue sin existir y se deja constancia de que se procede por excepción autorizada por el solicitante.
- **Límite**: MSW simula la API; no es integración contra APIAdmin real ni evidencia de CORS (P1).

## R6. Semántica de `sessionStorage` entre pestañas
- Cada pestaña (contexto de navegación de nivel superior) tiene su propio `sessionStorage` por origen.
- **Pestaña nueva por URL, marcador o barra de direcciones**: empieza vacía → pide login (US4.5).
- **Duplicar pestaña**: los navegadores principales copian el `sessionStorage` en ese momento (US4.6).
- **Restaurar pestaña cerrada / restaurar sesión del navegador**: suele restaurarse el `sessionStorage` asociado.
- **`window.open` / enlaces `target="_blank"`**: según especificación HTML se copiaba; los navegadores modernos con `noopener` por defecto en `_blank` generalmente **no** copian. Comportamiento variable → no se asume.
- Tras la copia las sesiones son independientes: logout en una no afecta la otra (no se usa `storage` event ni `BroadcastChannel`).
- **Consecuencia de diseño**: toda sesión encontrada al arrancar se trata como no confiable y pasa por la restauración completa (esquema → `expires_at` → `/me`). El logout limpia solo la pestaña actual; el token copiado sigue válido en backend hasta su vencimiento (no hay endpoint de logout; aceptado y documentado).

## R7. Retorno post-login seguro
- **Decisión**: `returnTo` se guarda como `state` de navegación (no query string). Se acepta solo si: empieza con `/`, no con `//`, no contiene `\` ni esquema, coincide con una ruta registrada y el rol la permite. Si no, `/`.
- **Alternativa rechazada**: `?next=` en URL (superficie de redirección abierta).

## R8. Zona horaria
- **Decisión**: `Intl.DateTimeFormat().resolvedOptions().timeZone`; mapa de alias de enlace antiguos (p. ej. `America/Buenos_Aires` → `America/Argentina/Buenos_Aires`); si el login responde 422 por `timezone`, se muestra "Tu zona horaria no es compatible con el servidor" **sin** reintentar con otra zona en silencio (spec, Edge Cases y FR-004).
- Se guarda junto a la sesión solo para mostrar el vencimiento local.

## R9. Respuestas tardías
- **Decisión**: contador `generation` en el store; cada request captura la generación al iniciar y se descarta si al resolverse no coincide (también antes de tratar un 401). Además `AbortController` por generación, abortado en logout/expiración/401/nuevo login; su señal se publica como `sessionAbortSignal` (data-model §6).
- **Razón**: abortar no siempre llega a tiempo; la comparación de generación garantiza FR-019c.

## R10. Expiración
- **Decisión**: `setTimeout` hasta `expires_at` (re-armado en cambios de visibilidad, ya que los timers se demoran en pestañas en segundo plano) + comprobación en cada navegación protegida y antes de cada request. 401 en uso → expiración. 403 → acceso denegado sin cerrar sesión. Red → error recuperable.
- Límite de `setTimeout` (~24,8 días) no aplica: el token vence a medianoche.

## R11. Prototipo legado
- **Decisión (C1, 2026-10-13)**: la SPA React + TS reemplaza al prototipo HTML/JS. El prototipo se conserva sin cambios en `prototypes/legacy/` como referencia, fuera del punto de entrada (`index.html` nuevo de Vite), de `tsconfig` (`include: src, tests`) y de ESLint.
- **No se migra**: sesión en `localStorage`, URL de API guardada en `localStorage`, router por hash ni Chart.js por CDN. La sesión usa `sessionStorage` (FR-019) y la URL viene de `VITE_API_BASE_URL` (FR-020).
- **Alternativas**: migrar el prototipo (contradice la sesión y la configuración de 001); borrarlo (se pierde la referencia de pantallas).
