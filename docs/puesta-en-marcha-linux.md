# Proyecto original en Linux: Firebase → ETL → API → FrontAdmin

Preparado el **26/10/2026** con el código de esta carpeta. Este recorrido usa los módulos originales y la base `anti_procrastinacion`, con datos del Firebase autorizado. No ejecuta `scripts/demo.ps1`, `prepare.py`, `real-tests.mjs` ni carga datos de muestra.

**Límite actual:** en esta PC no tenemos una credencial válida ni acceso al Firebase original. Los comandos y el verificador están preparados; la extracción original solo se puede comprobar cuando el responsable proporcione acceso o una credencial nueva de ese proyecto. La contraseña del SUPERADMIN de la muestra local no se traslada automáticamente a otra base.

## 1. Qué se ejecuta y cómo se conecta

```text
App móvil → Firebase/Firestore
                  ↓ lectura con cuenta de servicio
ETL_Admin/Analitycs/service → PostgreSQL: anti_procrastinacion
                  └────────→ Redis: invalida admin:analytics:*
                                      ↑
FrontAdmin (5173) → APIAdmin/FastApi/service (8000) → Redis / PostgreSQL
```

| Componente | Ubicación elegida | Función |
|---|---|---|
| Persistencia | `APIAdmin/FastApi/docker-compose.yml` | Un único PostgreSQL y un único Redis compartidos |
| API original actualizada | `APIAdmin/FastApi/service` | Autenticación, perfil, administradores y reportes |
| ETL original | `ETL_Admin/Analitycs/service` | Lee Firestore, transforma y carga PostgreSQL; invalida Redis directamente |
| Panel original | `FrontAdmin` | React/Vite; consulta únicamente la API |

No iniciar además el compose de `ETL_Admin/Analitycs` ni el de `APIAdmin/Api`: duplicarían los servicios o sus puertos. `APIAdmin/Api` es otra copia; las correcciones verificadas de país y validación están en **`APIAdmin/FastApi`**. Tampoco levantar una API desde el repo del ETL.

Esta guía ejecuta API y ETL en el host Linux y las bases en Docker. Por eso ambos usan `127.0.0.1` y los puertos publicados; los nombres Docker `postgres`/`redis` serían para procesos dentro de su red de contenedores.

## 2. Requisitos y carpetas

Necesitás Python **3.12** con venv, Node.js **24** con npm y Docker Engine con el complemento **Compose v2**. Son las versiones de referencia del entorno comprobado; las dependencias están fijadas en los requirements y el lockfile. En Ubuntu/Debian, instalar las utilidades básicas si faltan:

```bash
sudo apt update
sudo apt install -y python3 python3-venv python3-pip git curl
python3 --version
node --version
npm --version
docker --version
docker compose version
docker info >/dev/null
```

Si Python no es 3.12, usar el ejecutable `python3.12` al crear los entornos. Instalar Node/Docker según la distribución si esos comandos todavía no existen. No continuar con una versión de Node que rechace Vite o con Docker sin acceso al daemon.

Conservar las carpetas hermanas y traer **los cambios locales actuales** de FrontAdmin y APIAdmin/FastApi al Linux destino. Una copia antigua del remoto puede no tener las correcciones aunque los specs estén presentes. No copiar el `.venv` de otra PC: se recrea.

```bash
export TP_ROOT="/ruta/real/al/directorio-que-contiene-los-tres-repos"
export API_DIR="$TP_ROOT/APIAdmin/FastApi"
export ETL_DIR="$TP_ROOT/ETL_Admin/Analitycs"
export FRONT_DIR="$TP_ROOT/FrontAdmin"
test -f "$API_DIR/service/app/main.py"
test -f "$ETL_DIR/service/app/etl/etl_firestore_to_postgres.py"
test -f "$FRONT_DIR/package-lock.json"
```

Estas variables se vuelven a definir en cada terminal. Reemplazá la primera ruta; las demás se derivan de ella. Las comillas permiten espacios.

## 3. Crear entornos de API y ETL

```bash
python3 -m venv "$API_DIR/service/.venv-linux"
"$API_DIR/service/.venv-linux/bin/python" -m pip install -r "$API_DIR/service/requirements.txt"
python3 -m venv "$ETL_DIR/service/.venv-linux"
"$ETL_DIR/service/.venv-linux/bin/python" -m pip install -r "$ETL_DIR/service/requirements.txt"
```

Los comandos siguientes usan rutas explícitas a cada Python; no dependen de activar el entorno correcto. Mantener estos entornos locales fuera de Git.

Para que no aparezcan como archivos para subir, agregar sus patrones al exclude **local** de cada repositorio (no modifica el ignore compartido):

```bash
for repo in "$TP_ROOT/APIAdmin" "$TP_ROOT/ETL_Admin"; do
  exclude_file=$(git -C "$repo" rev-parse --path-format=absolute --git-path info/exclude)
  printf '\n.venv-linux/\n.env\n' >> "$exclude_file"
done
```

## 4. Una configuración de conexión para los tres procesos

Crear el archivo del compose solo si no existe y editarlo:

```bash
cd "$API_DIR"
test -f .env || cp .env.example .env
chmod 600 .env
nano .env
```

Valores que deben quedar definidos allí, reemplazando la contraseña. Si la base ya existe, usar sus credenciales reales, no inventar otras:

```dotenv
POSTGRES_HOST=127.0.0.1
POSTGRES_PORT=5432
POSTGRES_DB=anti_procrastinacion
POSTGRES_USER=analytics_user
POSTGRES_PASSWORD=REEMPLAZAR_CON_LA_CLAVE_REAL_DE_POSTGRES
REDIS_HOST=127.0.0.1
REDIS_PORT=6379
REDIS_DB=0
```

Para una instalación nueva, elegir una contraseña larga sin espacios, comillas ni barras invertidas: el DSN actual concatena sus campos. Para una base existente, cambiar el `.env` **no cambia** la contraseña guardada en el volumen. Si ya hay PostgreSQL/Redis originales funcionando fuera de este compose, usar sus datos y omitir el arranque de contenedores nuevos.

Copiar **solo la conexión** a API y ETL, conservando sus otras variables. Este comando escribe los `.env` de esos dos servicios, conserva hashes existentes y completa los secretos obligatorios que estén vacíos. No crea ni modifica administradores de PostgreSQL:

```bash
"$API_DIR/service/.venv-linux/bin/python" - <<'PY'
import os, secrets
from pathlib import Path
import bcrypt
from dotenv import dotenv_values, set_key
root = Path(os.environ['TP_ROOT'])
api = root / 'APIAdmin/FastApi'
source = dotenv_values(api / '.env')
keys = ['POSTGRES_HOST','POSTGRES_PORT','POSTGRES_DB','POSTGRES_USER','POSTGRES_PASSWORD',
        'REDIS_HOST','REDIS_PORT','REDIS_DB']
if any(not source.get(key) for key in keys):
    raise SystemExit('Faltan variables de conexión en APIAdmin/FastApi/.env')
if source['POSTGRES_PASSWORD'] in ('changeme','REEMPLAZAR_CON_LA_CLAVE_REAL_DE_POSTGRES'):
    raise SystemExit('Completar primero la contraseña real de PostgreSQL')
if source['POSTGRES_DB'].startswith(('panel_demo_', 'panel_contract_')):
    raise SystemExit('Elegir la base original, no la muestra local')
for target in [api / 'service/.env', root / 'ETL_Admin/Analitycs/service/.env']:
    target.touch(mode=0o600, exist_ok=True)
    for key in keys:
        set_key(str(target), key, source[key])
    target.chmod(0o600)
target = api / 'service/.env'
existing = dotenv_values(target)
defaults = {
    'ENVIRONMENT':'qa',
    'DEFAULT_CLIENT_TIMEZONE':'America/Argentina/Buenos_Aires',
    'CORS_ALLOW_ORIGINS':'http://127.0.0.1:5173,http://localhost:5173',
    'ADMIN_USERNAME':'fallback_' + secrets.token_hex(12),
    'ADMIN_PASSWORD_HASH':bcrypt.hashpw(secrets.token_bytes(32), bcrypt.gensalt()).decode(),
    'TEST_ADMIN_USER':'disabled_' + secrets.token_hex(12),
    'TEST_ADMIN_PASSWORD':secrets.token_urlsafe(32),
    'ETL_CACHE_INVALIDATION_SECRET':secrets.token_urlsafe(32),
}
for key, value in defaults.items():
    if not existing.get(key):
        set_key(str(target), key, value)
print('Conexiones alineadas y variables obligatorias completas; no se imprimen secretos.')
PY
nano "$API_DIR/service/.env"
```

Revisar que `CORS_ALLOW_ORIGINS` incluya **el origen exacto que abrirás**, y que `ENVIRONMENT=qa` si querés Swagger. El hash `ADMIN_PASSWORD_HASH` también firma los tokens: conservarlo entre reinicios. El acceso normal del panel usa `admin_users`; el fallback de entorno es un pendiente del backend y no debe ser la cuenta de la muestra final. No guardar claves en FrontAdmin ni publicar estos `.env`.

## 5. Levantar PostgreSQL y Redis, y comprobar el esquema

```bash
cd "$API_DIR"
docker compose up -d postgres redis
docker compose ps
docker compose exec -T postgres sh -c 'pg_isready -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
docker compose exec -T redis redis-cli ping
```

Esperar PostgreSQL disponible y `PONG`. El compose original contiene **solo las bases**, no arranca automáticamente la API ni el ETL. Su DDL de inicialización se ejecuta solo cuando el volumen está vacío.

Si el volumen ya tenía datos, hacer un respaldo antes de aplicar el esquema compatible del código actual:

```bash
umask 077
mkdir -p "$TP_ROOT/backups-locales"
docker compose exec -T postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' \
  > "$TP_ROOT/backups-locales/admin-$(date +%Y%m%d-%H%M%S).dump"
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < postgre.sql
docker compose exec -T postgres sh -c 'psql -v ON_ERROR_STOP=1 -U "$POSTGRES_USER" -d "$POSTGRES_DB"' < indexes.sql
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" -c "\dt"'
```

El DDL usa `IF NOT EXISTS`; no borra las filas. Si falla por un esquema antiguo incompatible, resolver esa diferencia desde el respaldo; **no borrar el volumen para ocultar el error**. Los respaldos también contienen información privada: mantenerlos fuera de Git. Si las bases son externas al compose, ejecutar el DDL y respaldo contra esa instancia con sus herramientas, sin crear una segunda base en paralelo.

## 6. Conectar el Firebase original

Conseguir del responsable del proyecto una cuenta de servicio con lectura de Firestore, o acceso autorizado para emitir una nueva. No hace falta recuperar el archivo exacto de la otra PC: puede emitirse otra credencial del **mismo proyecto**, con los permisos adecuados. Sin ese acceso no hay un comando local que lo reemplace. Crear otro Firebase vacío no recupera los datos originales.

Guardar el JSON fuera de los repositorios, por ejemplo:

```bash
mkdir -p "$HOME/.config/tp-procras"
chmod 700 "$HOME/.config/tp-procras"
# Copiar el JSON recibido a ~/.config/tp-procras/firebase-original.json
chmod 600 "$HOME/.config/tp-procras/firebase-original.json"
realpath "$HOME/.config/tp-procras/firebase-original.json"
nano "$ETL_DIR/service/.env"
```

Agregar en ese `.env` la ruta **absoluta real** que imprimió `realpath`:

```dotenv
FIREBASE_CREDENTIALS_PATH='/home/TU_USUARIO/.config/tp-procras/firebase-original.json'
```

No escribir literalmente `~` ni `$HOME` dentro del valor: el ETL entrega esa ruta al SDK. El frontend y la API no necesitan el JSON; solo el ETL.

La estructura que lee el ETL actual es:

```text
users/{uid}
  activity/{YYYY-MM-DD}
  appUsage/{id}
  tasks/{id}
groups/{groupId}
  members/{uid}
  challenges/{id}
```

El diagnóstico viejo `check_firebase_connection.py` enumera colecciones planas antiguas. No usar su lista como prueba de que faltan los datos anidados actuales. El verificador que acompaña esta guía consulta `users` y `groups`; la corrida ETL confirma la lectura de sus subcolecciones.

## 7. Cargar datos originales con el ETL

Con las conexiones y credencial anteriores completas:

```bash
cd "$ETL_DIR/service"
"$ETL_DIR/service/.venv-linux/bin/python" -B -m app.etl.etl_firestore_to_postgres
```

Esperar `ETL finalizado` y revisar `loaded`/`skipped` por tabla. `loaded` cuenta registros procesados/upsert, no solo nuevos; repetir no debería duplicar claves naturales. El ETL no es una copia completa de borrados de Firestore: actualiza/inserta, no elimina automáticamente los documentos que desaparecieron del origen.

`challenges` descartados son un pendiente conocido de progreso individual. Otros descartes deben revisarse: una edad inválida puede excluir un usuario completo y afectar la población sincronizada. Una excepción antes de terminar puede revertir la transacción; no dar la carga por hecha por un mensaje intermedio.

Verificar cantidades en **el PostgreSQL compartido**:

```bash
cd "$API_DIR"
docker compose exec -T postgres sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<'SQL'
SELECT 'usuarios' AS tabla, COUNT(*) FROM dim_users
UNION ALL SELECT 'tareas', COUNT(*) FROM fact_tasks
UNION ALL SELECT 'uso_apps', COUNT(*) FROM fact_app_usage
UNION ALL SELECT 'actividad', COUNT(*) FROM fact_user_activity
UNION ALL SELECT 'desafios', COUNT(*) FROM fact_challenges;
SELECT rol, COUNT(*) FROM admin_users GROUP BY rol;
SQL
```

Aquí no hay un “10 usuarios” obligatorio: deben coincidir con lo efectivamente sincronizado de tu proyecto. Si `users=0` y sabés que hay usuarios en Firebase, revisar proyecto, permisos, estructura y descartes.

El ETL invalida `admin:analytics:*` directamente en **el mismo Redis y DB** que consulta la API. Si avisa que no pudo invalidar, SQL puede estar actualizado y el panel seguir viendo datos anteriores durante 5–15 minutos. Corregir Redis y repetir la corrida; no usar `FLUSHALL` sobre una instancia compartida.

## 8. Cuenta SUPERADMIN original

Los administradores se guardan en PostgreSQL, separados de los usuarios de Firebase. Si el conteo anterior ya muestra un SUPERADMIN, ingresar con esa cuenta; no intentar crear otro ni resetear su contraseña.

Solo si **todavía no existe**, usar el CLI disponible en el repo del ETL:

```bash
cd "$ETL_DIR/service"
"$ETL_DIR/service/.venv-linux/bin/python" -B -m app.cli.create_superadmin
```

Pide usuario, email y contraseña por terminal, sin poner la clave en el comando. Crea un único SUPERADMIN con bcrypt. APIAdmin/FastApi no trae ese CLI, por eso se usa el del ETL apuntando a la misma base. No usar las cuentas `superadmin_demo` o `muestra_operador` salvo que se hayan creado expresamente en la base original.

## 9. Terminal A: API original

```bash
cd "$API_DIR/service"
"$API_DIR/service/.venv-linux/bin/python" -B -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Dejar esta terminal abierta. En otra terminal:

```bash
curl --fail --silent --show-error http://127.0.0.1:8000/health
```

Esperado `{"status":"ok"}`. Esto confirma HTTP; las consultas autenticadas comprueban además SQL/Redis. Swagger: `http://127.0.0.1:8000/docs` con `ENVIRONMENT=qa`.

## 10. Terminal B: FrontAdmin original

```bash
cd "$FRONT_DIR"
npm ci
VITE_API_BASE_URL=http://127.0.0.1:8000 npm run typecheck
npm run lint
VITE_API_BASE_URL=http://127.0.0.1:8000 npm run build
VITE_API_BASE_URL=http://127.0.0.1:8000 npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Abrir **http://127.0.0.1:5173** e ingresar con el SUPERADMIN de la base original. La variable en el comando tiene prioridad sobre archivos `.env` antiguos, evitando apuntar al backend de otra PC. Mantener esta terminal abierta.

Si Linux no tiene Node/npm instalados pero sí Docker, se puede ejecutar **el mismo FrontAdmin** con Node 24 en un contenedor de herramientas. Es una alternativa al bloque anterior; no ejecutarla al mismo tiempo:

```bash
docker run --rm -it --init --network host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  -e VITE_API_BASE_URL=http://127.0.0.1:8000 \
  -v "$FRONT_DIR:/work" -w /work node:24-bookworm \
  sh -c 'npm ci && npm run typecheck && npm run lint && npm run build && npm run dev -- --host 127.0.0.1 --port 5173 --strictPort'
```

La red host de Linux permite que Vite y el navegador usen la misma API local. No cambia la base ni genera datos ficticios.

Para comprobar el build en vez de Vite dev: detener dev con Ctrl+C y ejecutar `VITE_API_BASE_URL=http://127.0.0.1:8000 npm exec vite preview -- --host 127.0.0.1 --port 5173 --strictPort`. El build ya incorpora la URL que recibió `npm run build`; cambiarla exige reconstruir.

## 11. Terminal C: prueba real sin modificar datos

El script preparado compara HTTP con SQL real, comprueba Redis, login, identidad, CORS para GET/POST/PATCH/DELETE, promedios, países y repetición de consultas. No crea usuarios, no cambia contraseñas, no carga fixtures y no vacía cachés. Solicita la contraseña actual con entrada oculta:

```bash
"$API_DIR/service/.venv-linux/bin/python" -B "$FRONT_DIR/scripts/linux/verificar_original.py" \
  --api http://127.0.0.1:8000 --origin http://127.0.0.1:5173 --firebase
```

`--firebase` incluye una lectura del Firebase configurado para el ETL. Para repetir solo la conexión panel/API/SQL/Redis, omitir ese flag. Si una variable de conexión exportada contradice un `.env`, el verificador pide corregirla. No imprime contraseñas, tokens ni documentos de Firebase.

Completar después el recorrido visible:

1. Dashboard: total de usuarios, activos y top de apps; comparar con el resumen de carga.
2. Promedios: total de tareas dividido por todos los usuarios sincronizados; cambiar completadas/no completadas. Con cero usuarios corresponde “Sin datos”; cero tareas con usuarios corresponde `0`.
3. País: elegir uno y comprobar que su porcentaje conserva el total global; volver a Todos los países y usar Actualizar.
4. Perfil: comprobar lectura y, si querés, cambiar el email de la propia cuenta.
5. Administradores: probar alta/edición/desactivación/reactivación con una cuenta creada para ese propósito, conservando el SUPERADMIN. La prueba automática anterior es de solo lectura y no hace este CRUD.
6. Ingresar como Admin y comprobar que no tiene acceso a gestionar administradores.

Los otros tests de frontend (`npm test -- --project unit --project integration`) usan simulaciones para probar estados y permisos de UI; no sustituyen este recorrido real. No ejecutar `-Paso Pruebas`/`real-tests.mjs` contra el proyecto original: están restringidos a la base local de muestra.

## 12. Repetir el arranque y sincronizar

Una vez configurado: definir las variables del paso 2, `cd "$API_DIR" && docker compose up -d`, abrir API (paso 9), abrir frontend (paso 10), y ejecutar ETL (paso 7) cuando necesites sincronizar. Actualizar en el panel **no ejecuta el ETL**: consulta la API y puede usar su caché.

El `run_etl.sh` del repo tiene una ruta absoluta de otra PC. Para programarlo cada 12 horas, generar un wrapper con **las rutas reales de las variables de esta guía**:

```bash
mkdir -p "$HOME/.local/bin" "$HOME/.local/state/tp-procras"
chmod 700 "$HOME/.local/state/tp-procras"
"$ETL_DIR/service/.venv-linux/bin/python" - <<'PY'
import os, shlex
from pathlib import Path
service = Path(os.environ['ETL_DIR']) / 'service'
wrapper = Path.home() / '.local/bin/tp-procras-etl'
wrapper.write_text('#!/usr/bin/env bash\nset -euo pipefail\ncd ' + shlex.quote(str(service))
                   + '\nexec .venv-linux/bin/python -B -m app.etl.etl_firestore_to_postgres\n')
wrapper.chmod(0o700)
PY
"$HOME/.local/bin/tp-procras-etl"
printf '0 */12 * * * "%s/.local/bin/tp-procras-etl" >> "%s/.local/state/tp-procras/etl.log" 2>&1\n' "$HOME" "$HOME"
crontab -e
```

Agregar en el editor la línea que imprimió `printf`, conservando las otras tareas existentes. Hacerlo después de que el wrapper termine bien manualmente. Esa agenda necesita que Linux esté encendido. Para detener el proyecto, Ctrl+C en API/frontend y `docker compose stop` en `APIAdmin/FastApi`; conserva los volúmenes.

## 13. Diagnóstico rápido

| Síntoma | Qué revisar |
|---|---|
| 8000/5173 ocupado | `ss -ltnp \| grep -E ':(8000\|5173\|5432\|6379)\b'`; identificar el proceso antes de detenerlo |
| Conexión SQL rechazada | Estado de PostgreSQL, host/puerto, contraseña del volumen existente, coincidencia de los tres `.env` |
| ETL carga pero panel vacío | API y ETL deben apuntar a la misma base; revisar Redis DB y el resultado de invalidación |
| CORS en navegador | Origen exacto, incluyendo puerto; reiniciar API tras cambiar `CORS_ALLOW_ORIGINS` |
| 401 o expiración al llegar medianoche | Volver a ingresar; el token vence a la medianoche local del cliente |
| Credencial inexistente/PermissionDenied | Ruta absoluta del JSON, proyecto y permisos Firestore; requiere al responsable del Firebase original |
| `skipped` o error de FK | Revisar transformación del perfil y registros hijos; no inventar filas para que pase |
| País o promedio todavía bloqueado | Se está ejecutando una copia vieja de FrontAdmin; llevar los cambios actuales y reconstruir/reiniciar |
| Otras métricas “No disponibles” | Ver [lista de pendientes](analiticas-no-disponibles.md); no se arreglan cambiando contraseñas o reiniciando |

Acceso desde otra computadora: `127.0.0.1` siempre apunta a **esa computadora**. En una LAN autorizada, exponer API y Vite con `--host 0.0.0.0`, construir/iniciar el frontend con `VITE_API_BASE_URL=http://IP_DEL_LINUX:8000` y permitir `http://IP_DEL_LINUX:5173` en CORS. No usar `0.0.0.0` como URL del navegador. Esta guía prepara ejecución local con datos originales; publicar el sistema en Internet requiere un despliegue adicional.
