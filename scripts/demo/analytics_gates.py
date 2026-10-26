"""P3/P10: HTTP + PostgreSQL + Redis reales, en una base exclusiva de pruebas.

Ejecutar con el Python WSL de demo, como root. Nunca vacía la base de muestra.
"""
import hashlib
import json
import os
from pathlib import Path
import secrets
import subprocess
import sys
import time

sys.dont_write_bytecode = True
import bcrypt
import httpx
import psycopg
import redis
from common import LOCAL, SERVICE, WORKSPACE, load_config
from prepare import postgres

DATABASE = 'panel_contract_analytics_20261025'
MARKER = 'tp-procras-analytics-gates-v1'
PORT = 8001
REDIS_DB = 14


def environment():
    env = dict(load_config()['env'])
    env.update(POSTGRES_DB=DATABASE, REDIS_DB=str(REDIS_DB))
    return env


def connection(database=DATABASE):
    env = environment()
    return psycopg.connect(host=env['POSTGRES_HOST'], port=int(env['POSTGRES_PORT']),
                          dbname=database, user=env['POSTGRES_USER'], password=env['POSTGRES_PASSWORD'])


def serve():
    os.environ.update(environment())
    os.chdir(SERVICE)
    sys.path.insert(0, str(SERVICE))
    import uvicorn
    uvicorn.run('app.main:app', host='127.0.0.1', port=PORT, log_level='warning', access_log=False)


def main():
    if os.geteuid() != 0:
        raise RuntimeError('Ejecutar con -u root en Ubuntu')
    LOCAL.mkdir(parents=True, exist_ok=True)
    existed = bool(postgres(f"SELECT 1 FROM pg_database WHERE datname = '{DATABASE}';"))
    if not existed:
        postgres(f'CREATE DATABASE {DATABASE} OWNER panel_demo_tp;')
    if postgres(f"SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = '{DATABASE}';") != 'panel_demo_tp':
        raise RuntimeError('La base de pruebas tiene otro propietario; no se modifica')
    with connection() as conn:
        if existed:
            row = conn.execute("SELECT to_regclass('public.demo_contract_marker')").fetchone()
            if row[0] is None or conn.execute('SELECT marker FROM demo_contract_marker').fetchall() != [(MARKER,)]:
                raise RuntimeError('Base existente sin identificación de pruebas; no se modifica')
        else:
            conn.execute('CREATE TABLE demo_contract_marker (marker text PRIMARY KEY)')
            conn.execute('INSERT INTO demo_contract_marker VALUES (%s)', (MARKER,))
        conn.execute((WORKSPACE / 'APIAdmin/FastApi/postgre.sql').read_text(encoding='utf-8-sig'))
    cache = redis.Redis(host='127.0.0.1', port=6379, db=REDIS_DB, decode_responses=True)
    marker_key = 'tp-procras:analytics-gates:owner'
    if cache.get(marker_key) != MARKER:
        if cache.dbsize() != 0:
            raise RuntimeError('Redis DB14 tiene datos ajenos a estas pruebas; no se modifica')
        cache.set(marker_key, MARKER)

    def clear_cache():
        # Solo estas claves, exclusivamente dentro de la DB14 identificada.
        for pattern in ['admin:analytics:tasks:*', 'admin:analytics:country:*']:
            keys = list(cache.scan_iter(match=pattern))
            if keys:
                cache.delete(*keys)

    def snapshot():
        with connection(load_config()['env']['POSTGRES_DB']) as conn:
            # Incluye hashes y cuentas en memoria para comprobar preservación;
            # nunca se escriben en el informe ni en consola.
            return {t: conn.execute(f'SELECT * FROM {t} ORDER BY 1').fetchall()
                    for t in ['dim_users', 'fact_tasks', 'admin_users', 'fact_app_usage', 'fact_user_activity']}

    before = snapshot()
    passwords = [secrets.token_urlsafe(24), secrets.token_urlsafe(24)]
    with connection() as conn:
        conn.execute('DELETE FROM admin_users')
        for username, password, role in zip(['gate_superadmin', 'gate_admin'], passwords, ['SUPERADMIN', 'Admin']):
            conn.execute('INSERT INTO admin_users (username,password_hash,rol) VALUES (%s,%s,%s)',
                         (username, bcrypt.hashpw(password.encode(), bcrypt.gensalt()).decode(), role))

    checks = []

    def check(name, condition):
        checks.append({'name': name, 'passed': bool(condition)})
        if not condition:
            print('FALLÓ: ' + name, flush=True)

    def seed(countries, tasks=()):
        with connection() as conn:
            # DELETE explícitos sobre la base exclusiva, sin CASCADE.
            if conn.info.dbname != DATABASE:
                raise RuntimeError('Destino de pruebas inválido')
            for table in ['fact_tasks', 'fact_user_activity', 'fact_app_usage', 'fact_challenges', 'fact_user_groups', 'dim_users']:
                conn.execute(f'DELETE FROM {table}')
            for index, country in enumerate(countries):
                conn.execute('INSERT INTO dim_users (user_id,country) VALUES (%s,%s)', (f'gate_user_{index}', country))
            for index, status in enumerate(tasks):
                conn.execute('INSERT INTO fact_tasks (user_id,task_id,status) VALUES (%s,%s,%s)', ('gate_user_0', f'task_{index}', status))
        clear_cache()

    process = None
    report = {'database': DATABASE, 'redis_db': REDIS_DB, 'transport': 'HTTP real, sin mocks', 'checks': checks}
    completed = False
    try:
        with (LOCAL / 'analytics-gates-api.log').open('w', encoding='utf-8') as log:
            process = subprocess.Popen([sys.executable, '-B', str(Path(__file__).resolve()), '--serve'], stdout=log, stderr=log)
            with httpx.Client(base_url=f'http://127.0.0.1:{PORT}', timeout=10, trust_env=False) as client:
                for _ in range(120):
                    if process.poll() is not None:
                        raise RuntimeError('No arrancó la API de pruebas; revisar el log privado')
                    try:
                        if client.get('/health').status_code == 200:
                            break
                    except httpx.RequestError:
                        pass
                    time.sleep(0.25)
                else:
                    raise RuntimeError('La API de pruebas no respondió a tiempo')
                headers = []
                for username, password in zip(['gate_superadmin', 'gate_admin'], passwords):
                    response = client.post('/api/admin/auth/login', json={'username': username, 'password': password, 'timezone': 'America/Argentina/Buenos_Aires'})
                    if response.status_code != 200:
                        raise RuntimeError('Falló el acceso de la cuenta temporal de pruebas')
                    token = response.json().get('access_token') or response.json().get('token')
                    headers.append({'Authorization': f'Bearer {token}', 'X-Client-Timezone': 'America/Argentina/Buenos_Aires'})

                def get(path, params=None, actor=0):
                    response = client.get('/api/admin/analytics/' + path, params=params, headers=headers[actor])
                    check('HTTP 200 ' + path + ' ' + str(params), response.status_code == 200)
                    return response.json()

                # P3: cuatro usuarios sin tareas, no solo los que tienen actividad.
                for label, users, tasks, expected in [
                    ('5 usuarios / 3 tareas', ['Argentina'] * 5, ['completed', 'completed', 'in_progress'], (0.6, 0.4, 0.2)),
                    ('usuarios sin tareas', ['Argentina'] * 5, [], (0, 0, 0)),
                    ('base vacía', [], [], (None, None, None)),
                    ('estado NULL incluido solo en total', ['Argentina'] * 5, ['completed', 'completed', 'in_progress', None], (0.8, 0.4, 0.2)),
                ]:
                    seed(users, tasks)
                    # Un valor de una versión anterior no debe contaminar el promedio.
                    for key in ['average', 'completed-average', 'not-completed-average']:
                        cache.set('admin:analytics:tasks:' + key, '999', ex=900)
                    for temperature in ['cold', 'warm']:
                        for actor in range(2):
                            for status in ['all', 'completed', 'not-completed']:
                                body = get('tasks/summary', {'status': status}, actor)
                                group = expected[2] if status == 'not-completed' else expected[1]
                                check(f'P3 {label} {temperature} cliente{actor} {status}', body == {
                                    'avg_tasks_per_user': expected[0], 'avg_completed_tasks_per_user': group, 'status_filter': status})
                    check('P3 claves v2 con TTL ' + label, all(cache.ttl('admin:analytics:tasks:v2:' + key) > 0
                          for key in ['average', 'completed-average', 'not-completed-average']))

                seed(['Argentina'] * 5 + ['Chile'] * 2 + [None] * 3)
                for actor in range(2):
                    for _ in range(2):
                        body = get('country', {'country': 'Chile'}, actor)
                        check('P10 Chile: 2 de 10 = 20%, no 100%', body == {'labels': ['Chile'], 'values': [2.0], 'percentages': [20.0]})
                check('P10 país inexistente', get('country', {'country': 'No existe'}) == {'labels': [], 'values': [], 'percentages': []})

                countries = ['Argentina', 'Argentina', 'argentina', 'Global', 'global', '', ' Chile ', 'Perú', 'Peru', None]
                seed(countries)
                cache.set('admin:analytics:country:global', json.dumps([{'country': 'incorrecto', 'count': 999, 'percentage': 100}]), ex=900)
                all_body = get('country')
                expected_counts = {value if value is not None else 'sin dato': countries.count(value) for value in countries}
                check('P10 global mantiene todas las categorías', dict(zip(all_body.get('labels', []), all_body.get('values', []))) == expected_counts)
                queries = ['Argentina', 'argentina', 'Global', 'global', '', ' Chile ', 'Perú', 'Peru']
                for iteration, sequence in enumerate([queries, list(reversed(queries))]):
                    for index, country in enumerate(sequence):
                        body = get('country', {'country': country}, (index + iteration) % 2)
                        count = countries.count(country)
                        check(f'P10 exacto {country!r} pasada{iteration}', body == {'labels': [country], 'values': [float(count)], 'percentages': [float(count * 10)]})
                        check('P10 global después del filtro ' + repr(country), get('country', actor=(index + 1) % 2) == all_body)
                versioned = list(cache.scan_iter(match='admin:analytics:country:v2:*'))
                check('P10 9 claves independientes con TTL', len(versioned) == 9 and all(cache.ttl(key) > 0 for key in versioned))
                seed([])
                check('P10 global vacío', get('country') == {'labels': [], 'values': [], 'percentages': []})
                check('P10 filtro vacío sin población', get('country', {'country': ''}) == {'labels': [], 'values': [], 'percentages': []})
                # Demuestra HIT: cambiar SQL sin invalidar no altera la lectura.
                seed(['Chile'] * 5, ['completed'])
                task_cached = get('tasks/summary', {'status': 'completed'})
                country_cached = get('country', {'country': 'Chile'})
                with connection() as conn:
                    conn.execute("INSERT INTO fact_tasks (user_id,task_id,status) VALUES ('gate_user_0','later','completed')")
                    conn.execute("UPDATE dim_users SET country='Argentina' WHERE user_id='gate_user_0'")
                check('P3 HIT real no vuelve a calcular SQL', get('tasks/summary', {'status': 'completed'}, 1) == task_cached)
                check('P10 HIT real no vuelve a calcular SQL', get('country', {'country': 'Chile'}, 1) == country_cached)
                clear_cache()
                check('P3 invalidación obtiene nuevo SQL', get('tasks/summary', {'status': 'completed'})['avg_tasks_per_user'] == 0.4)
                check('P10 invalidación obtiene nuevo SQL', get('country', {'country': 'Chile'}) == {'labels': ['Chile'], 'values': [4.0], 'percentages': [80.0]})
                completed = True
    finally:
        if process is not None and process.poll() is None:
            process.terminate()
            try:
                process.wait(timeout=10)
            except subprocess.TimeoutExpired:
                process.kill()
                process.wait()
        check('Base de muestra y cuentas sin modificaciones', snapshot() == before)
        check('Matriz ejecutada hasta el final', completed)
        report['source_sha256'] = {str(path.relative_to(SERVICE)): hashlib.sha256(path.read_bytes()).hexdigest() for path in
                                  [SERVICE / 'app/services/analytics_service.py', SERVICE / 'app/repositories/analytics_repository.py']}
        report['passed'] = sum(item['passed'] for item in checks)
        report['failed'] = len(checks) - report['passed']
        (LOCAL / 'analytics-gates.json').write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding='utf-8')
        print(json.dumps({key: report[key] for key in ['database', 'redis_db', 'passed', 'failed']}, ensure_ascii=False))
    if report['failed']:
        raise SystemExit(1)


if __name__ == '__main__':
    serve() if '--serve' in sys.argv else main()
