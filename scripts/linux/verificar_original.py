"""Comprobación de solo lectura del despliegue original, sin fixtures ni cuentas temporales.

Ejecutar con el Python de APIAdmin/FastApi/service/.venv-linux.
"""
import argparse
from collections import Counter
from decimal import Decimal
import getpass
import os
from pathlib import Path
import sys

from dotenv import dotenv_values
import httpx
import psycopg
import redis

ROOT = Path(os.environ.get('TP_ROOT', Path(__file__).resolve().parents[3])).resolve()
SERVICE = ROOT / 'APIAdmin/FastApi/service'
ETL = ROOT / 'ETL_Admin/Analitycs/service'
CONNECTION_KEYS = ['POSTGRES_HOST', 'POSTGRES_PORT', 'POSTGRES_DB', 'POSTGRES_USER', 'POSTGRES_PASSWORD',
                   'REDIS_HOST', 'REDIS_PORT', 'REDIS_DB']


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--api', default='http://127.0.0.1:8000')
    parser.add_argument('--origin', default='http://127.0.0.1:5173')
    parser.add_argument('--firebase', action='store_true', help='Comprobar además lectura del Firebase configurado para el ETL')
    args = parser.parse_args()
    api_env = dotenv_values(SERVICE / '.env')
    etl_env = dotenv_values(ETL / '.env')
    for key in CONNECTION_KEYS:
        if not api_env.get(key) or api_env.get(key) != etl_env.get(key):
            raise RuntimeError(f'{key}: falta o no coincide entre API y ETL; revisar ambos .env (sin compartir valores)')
        if key in os.environ and os.environ[key] != api_env[key]:
            raise RuntimeError(f'{key}: una variable exportada contradice el .env de la API')
    if api_env['POSTGRES_DB'].startswith(('panel_demo_', 'panel_contract_')):
        raise RuntimeError('Este comando es para la base original; detectó una base de muestra/pruebas')

    os.chdir(SERVICE)
    sys.path.insert(0, str(SERVICE))
    from app.config import settings

    if args.firebase:
        import firebase_admin
        from firebase_admin import credentials, firestore
        configured = etl_env.get('FIREBASE_CREDENTIALS_PATH')
        if not configured:
            raise RuntimeError('Falta FIREBASE_CREDENTIALS_PATH en el .env del ETL')
        credential = Path(configured).expanduser()
        if not credential.is_absolute():
            credential = ETL / credential
        firebase_admin.initialize_app(credentials.Certificate(str(credential)))
        firestore_db = firestore.client()
        # Solo lee la estructura actual; no imprime documentos ni identificadores.
        for collection in ['users', 'groups']:
            found = any(firestore_db.collection(collection).limit(1).stream())
            print(f'Firebase {collection}: lectura permitida; ' + ('hay documentos' if found else 'vacía'))

    username = input('Usuario del panel original: ').strip()
    password = getpass.getpass('Contraseña actual (no se guarda): ')
    passed = 0

    def check(name, condition):
        nonlocal passed
        if not condition:
            raise RuntimeError(name + ': no coincide; revisar ETL, conexión compartida y caché de esa instancia')
        passed += 1
        print('OK ' + name)

    with psycopg.connect(settings.postgres_dsn) as conn, httpx.Client(base_url=args.api.rstrip('/'), timeout=30, trust_env=False) as client:
        counts = {table: conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0]
                  for table in ['dim_users', 'fact_tasks', 'fact_app_usage', 'fact_user_activity', 'fact_challenges']}
        print('Conteos reales SQL: ' + ', '.join(f'{table}={count}' for table, count in counts.items()))
        account = conn.execute('SELECT is_active FROM admin_users WHERE username=%s', (username,)).fetchone()
        check('La cuenta existe en PostgreSQL y está activa', account is not None and account[0])
        cache = redis.Redis(host=settings.redis_host, port=settings.redis_port, db=settings.redis_db, socket_timeout=5)
        check('Redis de la API responde', cache.ping())
        check('API /health', client.get('/health').status_code == 200)
        for method in ['GET', 'POST', 'PATCH', 'DELETE']:
            response = client.options('/api/admin/admins', headers={'Origin': args.origin,
                'Access-Control-Request-Method': method, 'Access-Control-Request-Headers': 'authorization,content-type,x-client-timezone'})
            check('CORS ' + method, response.status_code == 200 and response.headers.get('access-control-allow-origin') == args.origin)
        login = client.post('/api/admin/auth/login', json={'username': username, 'password': password, 'timezone': 'America/Argentina/Buenos_Aires'})
        password = None
        if login.status_code != 200 or not isinstance(login.json().get('access_token'), str):
            raise RuntimeError('Login rechazado; verificar usuario y contraseña del PostgreSQL original')
        headers = {'Authorization': 'Bearer ' + login.json()['access_token'], 'Origin': args.origin,
                   'X-Client-Timezone': 'America/Argentina/Buenos_Aires'}

        def get(endpoint):
            response = client.get('/api/admin/' + endpoint, headers=headers)
            check('HTTP 200 + CORS: ' + endpoint, response.status_code == 200 and response.headers.get('access-control-allow-origin') == args.origin)
            return response.json()

        check('Identidad del panel original', get('admins/me').get('username') == username)
        users = counts['dim_users']
        completed = conn.execute("SELECT COUNT(*) FROM fact_tasks WHERE status='completed'").fetchone()[0]
        pending = conn.execute("SELECT COUNT(*) FROM fact_tasks WHERE status!='completed'").fetchone()[0]
        sql_countries = conn.execute('SELECT country, COUNT(*), ROUND(COUNT(*)::numeric / NULLIF((SELECT COUNT(*) FROM dim_users),0) * 100,2) FROM dim_users GROUP BY country').fetchall()

        def average_matches(actual, numerator):
            if users == 0:
                return actual is None
            return isinstance(actual, (int, float, str)) and abs(Decimal(str(actual)) - Decimal(numerator) / Decimal(users)) < Decimal('0.0000001')

        for iteration in range(2):
            check(f'Usuarios SQL/API pasada {iteration + 1}', get('analytics/users/total').get('total_users') == users)
            for status in ['all', 'completed', 'not-completed']:
                body = get('analytics/tasks/summary?status=' + status)
                check('Promedios SQL/API ' + status, body.get('status_filter') == status
                      and average_matches(body.get('avg_tasks_per_user'), counts['fact_tasks'])
                      and average_matches(body.get('avg_completed_tasks_per_user'), pending if status == 'not-completed' else completed))
            body = get('analytics/country')
            expected = Counter((country if country is not None else 'sin dato', float(count), float(pct)) for country, count, pct in sql_countries)
            actual = Counter(zip(body.get('labels', []), body.get('values', []), body.get('percentages', [])))
            check('País global SQL/API', actual == expected)
            for country, count, percentage in [row for row in sql_countries if row[0] is not None][:3]:
                response = client.get('/api/admin/analytics/country', params={'country': country}, headers=headers)
                check('País filtrado SQL/API con porcentaje global', response.status_code == 200
                      and response.json() == {'labels': [country], 'values': [float(count)], 'percentages': [float(percentage)]})
            check('País global tras filtros', get('analytics/country') == body)
    print(f'Comprobación original terminada: {passed} verificaciones correctas; sin modificar datos ni cuentas.')
    if users == 0:
        print('La conexión funciona, pero no hay usuarios sincronizados: revisar permisos/datos de Firebase y resultado del ETL antes de la muestra.')


if __name__ == '__main__':
    try:
        main()
    except RuntimeError as error:
        print('REVISAR: ' + str(error), file=sys.stderr)
        sys.exit(1)
    except Exception as error:
        # No imprimir parámetros de conexión, tokens ni respuestas privadas.
        print('No se completó la conexión original (' + type(error).__name__ + '). Revisar el paso de la guía; no se muestran credenciales.', file=sys.stderr)
        sys.exit(1)
