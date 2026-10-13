# Prototipo legado de FrontAdmin (solo referencia)

> **No es el frontend principal.** Desde el 2026-10-13 lo reemplaza la aplicación React +
> TypeScript planificada en `specs/001-acceso-panel/plan.md`. Se conserva aquí como referencia,
> fuera del punto de entrada y del build. No se migran su sesión en `localStorage`, su URL de API
> guardada en el navegador ni Chart.js por CDN. Las rutas de abajo son relativas a esta carpeta.
> Fue escrito contra `APIAdmin/Api`, no contra `APIAdmin/FastApi`; su CORS no verifica el de
> FastApi.

Panel de administración (estático, sin build tools) para el servicio
`APIAdmin/Api` (FastAPI). Permite:

- Iniciar y cerrar sesión como administrador.
- Probar y visualizar **todos** los endpoints de `/api/admin/analytics/*`
  (con filtros, gráficos y la respuesta JSON cruda de cada llamada).
- Si el usuario logueado tiene rol **superadmin**: crear, editar (contraseña/rol)
  y eliminar otros administradores (`/api/admin/admins`).

## Cómo correrlo

Es HTML/CSS/JS plano (sin Node/npm). Solo necesitás servirlo con cualquier
servidor estático, por ejemplo:

```bash
cd FrontAdmin/prototypes/legacy
python -m http.server 5500
```

o con la extensión "Live Server" de VS Code. Después abrí
`http://localhost:5500`.

> No abras `index.html` con doble clic (`file://`): algunos navegadores
> bloquean `fetch` a otro origen en ese modo. Usá siempre un servidor estático.

## Configuración de la API

Al entrar por primera vez, la app pregunta la URL base de la API (por defecto
`http://localhost:8000`). Se guarda en `localStorage` y se puede cambiar desde
el ícono de engranaje en la barra superior.

Para levantar la API, ver [APIAdmin/Api/README.md](../../../APIAdmin/Api/README.md) y
[APIAdmin/Api/service](../../../APIAdmin/Api/service). Se necesita:

```bash
cd APIAdmin/Api/service
uvicorn app.main:app --reload
```

Con CORS habilitado (`allow_origins=["*"]`) en `app/main.py`, no hace falta que
coincidan los orígenes de front y back en desarrollo.

## Estructura

```
FrontAdmin/prototypes/legacy/
  index.html          Shell de la app (navbar + contenedor de vistas)
  src/
    styles.css         Estilos (sin frameworks)
    config.js          Base URL de la API (persistida en localStorage)
    api.js             Cliente fetch (agrega Bearer token, maneja 401)
    session.js         Guardar/leer/borrar la sesión (token, username, role)
    router.js          Router por hash (#/login, #/dashboard, #/admins)
    views/
      login.js         Formulario de login
      dashboard.js      Un panel por cada endpoint de analytics, con filtros
      admins.js          CRUD de administradores (solo superadmin)
    components/
      navbar.js          Barra superior con navegación y logout
      charts.js          Helpers para renderizar gráficos (Chart.js)
    main.js              Punto de entrada: inicializa router + navbar
```

## Endpoints cubiertos

Auth: `POST /api/admin/auth/login`, `GET /api/admin/auth/me`.

Analytics (todos bajo `/api/admin/analytics`): `users/total`, `users/active`,
`screen-time/age-range`, `apps/top5`, `challenges/summary`, `tasks/summary`,
`tasks/by-status`, `devices`, `registration-period`, `age/average`, `gender`,
`country`.

Admins (requiere rol `superadmin`, bajo `/api/admin/admins`): `GET`, `POST`,
`PUT /{id}`, `DELETE /{id}`.
