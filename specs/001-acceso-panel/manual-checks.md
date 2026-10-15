# Verificaciones manuales pendientes — T044 y T050

Estado: **pendientes** (no hay herramienta de navegador disponible en esta sesión). jsdom/MSW **no** son evidencia del comportamiento de pestañas ni de la red real. Completar las columnas "Resultado" al ejecutar.

Requisitos: `npm run dev` (http://localhost:5173), un navegador con DevTools, y para los pasos marcados **[API real]** la API con CORS habilitado (ver `backend-request-cors.md`). Los pasos sin esa marca pueden verse con la API real o con cualquier backend que responda al contrato.

## T044 — Pestañas (US4.5, US4.6)

| # | Pasos | Esperado | Resultado (fecha / navegador / OK-NO) |
|---|-------|----------|----------------------------------------|
| 1 | **[API real]** Iniciar sesión en la pestaña A. Abrir una pestaña nueva (B) escribiendo la URL del panel. | B muestra el login y no contenido protegido (el storage es por pestaña). | |
| 2 | En A (con sesión) usar "Duplicar pestaña". | La copia muestra "Verificando sesión…" y luego el área privada (restaura desde su `sessionStorage` copiado). | |
| 3 | En la copia cerrar sesión. Volver a A. | A sigue autenticada y funcional (cierre independiente por pestaña). | |
| 4 | En A cerrar la pestaña y restaurarla (Ctrl+Shift+T). | Si el navegador conserva el storage, pasa por restauración; si no, muestra el login. Nunca contenido protegido sin verificar. Anotar cuál de los dos casos ocurrió. | |

## T050 — Auditoría SC-005 (sin contraseñas ni tokens fuera de lo permitido)

Permitido por contrato: contraseña en el cuerpo del `POST /login`; token en el header `Authorization` de requests protegidos; token y metadatos en `sessionStorage` (`frontadmin.session.v1`). No permitido: contraseña en storage/consola/URL; token en consola, URL o `localStorage`.

Auditoría estática ya realizada sobre `src/`: sin `console.*` (regla ESLint `no-console` activa) y sin `localStorage`.

| # | Pasos (DevTools abiertas: Application, Console, Network; activar "Preserve log") | Esperado | Resultado |
|---|----------|----------|-----------|
| 1 | **Login correcto [API real]**. | Network: `POST /login` (contraseña solo en body, ninguna en URL) y `GET /me` con `Authorization`. Application → Session Storage: solo la clave `frontadmin.session.v1` sin campo de contraseña. Local Storage vacío. Console sin contraseña ni token. | |
| 2 | **Login fallido** (contraseña errónea). | Sin cambios en storage; Console sin contraseña/token; el campo contraseña queda vacío. | |
| 3 | **Logout**. | `frontadmin.session.v1` eliminada; Console sin token; el botón Atrás no muestra contenido protegido. | |
| 4 | Revisar URLs de todas las requests. | Ninguna contiene usuario, contraseña ni token en query string. | |
