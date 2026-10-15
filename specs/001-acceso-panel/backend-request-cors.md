# Pedido al backend — CORS en `APIAdmin/FastApi` (bloquea T052)

## Evidencia actual (2026-10-15, lectura sin modificar nada)

- `APIAdmin/FastApi` **está en el workspace** (`APIAdmin/FastApi/service/app/main.py`). Es la instancia correcta; `APIAdmin/Api` es otra copia (usa `allow_origins=["*"]`) y **no** es la referencia.
- `main.py` registra `CORSMiddleware` solo si `settings.cors_allow_origins` (variable `CORS_ALLOW_ORIGINS`, CSV, sin comodines) no está vacío. Por defecto es `""` → **CORS deshabilitado**.
- Parámetros cuando se habilita: `allow_credentials=False`, métodos `GET, POST, PATCH, DELETE, OPTIONS`, headers `Authorization, Content-Type, X-Client-Timezone`. Ya cubren lo que usa FrontAdmin.
- No hay ninguna definición de `CORS_ALLOW_ORIGINS` en `.env`, `.env.example` ni `docker-compose.yml` de `APIAdmin/FastApi` (búsqueda de la clave). Por lo tanto, con la configuración del repo el navegador **bloquearía** las requests desde `http://localhost:5173`.
- Esto es lectura de código/configuración. No equivale a verificar en un navegador real: T052 sigue **pendiente**.

## Pedido concreto

1. Definir `CORS_ALLOW_ORIGINS=http://localhost:5173` en el entorno de desarrollo/QA de FastApi (y documentarlo en `.env.example`). El origen de producción es una condición de producción aparte y no bloquea las pruebas locales.
2. Reiniciar el servicio y confirmar que el middleware quedó activo.
3. Verificar el preflight (sustituir `<API>`):

```bash
curl -i -X OPTIONS <API>/api/admin/auth/login \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: POST" \
  -H "Access-Control-Request-Headers: content-type,x-client-timezone"
```
   Esperado: `200`, `Access-Control-Allow-Origin: http://localhost:5173`, `Access-Control-Allow-Headers` con `Content-Type` y `X-Client-Timezone`, `Access-Control-Allow-Methods` con `POST`.
4. Repetir con `Access-Control-Request-Method: GET` y `Access-Control-Request-Headers: authorization,x-client-timezone` sobre `/api/admin/admins/me`.
5. Un origen no listado (ej. `http://evil.example`) no debe recibir `Access-Control-Allow-Origin`.
6. Avisar para correr `quickstart.md` desde el navegador (T052) y `manual-checks.md`.

El frontend no usa `mode: 'no-cors'` ni proxy, y no se modifica el backend desde este trabajo.
