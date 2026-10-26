"""Preparación idempotente de una base local exclusiva. Ejecutar con el Python WSL de demo y usuario root."""
import json
import os
import secrets
import subprocess
from datetime import datetime, timedelta
from zoneinfo import ZoneInfo
import bcrypt
import psycopg
from common import CONFIG, LOCAL, WORKSPACE, load_config


def postgres(sql):
    result = subprocess.run(['/usr/sbin/runuser', '-u', 'postgres', '--', '/usr/bin/psql', '-X', '-v', 'ON_ERROR_STOP=1', '-At', '-d', 'postgres'], input=sql, text=True, capture_output=True, cwd='/tmp')
    if result.returncode:
        raise RuntimeError('No se pudo preparar PostgreSQL; no se imprimen parámetros privados')
    return result.stdout.strip()


def literal(value):
    return "'" + value.replace("'", "''") + "'"


def main():
    if os.geteuid() != 0:
        raise RuntimeError('La preparación de PostgreSQL debe ejecutarse con -u root dentro de WSL')
    LOCAL.mkdir(parents=True, exist_ok=True)
    if not CONFIG.exists():
        data = {'instance': 'tp-procras-local-demo-v1', 'superadmin': {'username': 'superadmin_demo', 'password': secrets.token_urlsafe(18)}, 'env': {
            'POSTGRES_HOST': '127.0.0.1', 'POSTGRES_PORT': '5432', 'POSTGRES_DB': 'panel_demo_20261025', 'POSTGRES_USER': 'panel_demo_tp', 'POSTGRES_PASSWORD': secrets.token_urlsafe(24),
            'REDIS_HOST': '127.0.0.1', 'REDIS_PORT': '6379', 'REDIS_DB': '13', 'ENVIRONMENT': 'qa',
            'ADMIN_USERNAME': 'fallback_demo_disabled', 'ADMIN_PASSWORD_HASH': bcrypt.hashpw(secrets.token_bytes(24), bcrypt.gensalt()).decode(),
            'TEST_ADMIN_USER': 'swagger_demo_disabled', 'TEST_ADMIN_PASSWORD': secrets.token_urlsafe(32), 'DEFAULT_CLIENT_TIMEZONE': 'America/Argentina/Buenos_Aires',
            'ETL_CACHE_INVALIDATION_SECRET': secrets.token_urlsafe(32), 'CORS_ALLOW_ORIGINS': 'http://127.0.0.1:5173,http://localhost:5173',
        }}
        CONFIG.write_text(json.dumps(data, indent=2), encoding='utf-8')
        CONFIG.chmod(0o600)
    data = load_config()
    env = data['env']
    if not postgres("SELECT 1 FROM pg_roles WHERE rolname = 'panel_demo_tp';"):
        postgres('CREATE ROLE panel_demo_tp LOGIN PASSWORD ' + literal(env['POSTGRES_PASSWORD']) + ';')
    if not postgres("SELECT 1 FROM pg_database WHERE datname = 'panel_demo_20261025';"):
        postgres('CREATE DATABASE panel_demo_20261025 OWNER panel_demo_tp;')
    if postgres("SELECT pg_get_userbyid(datdba) FROM pg_database WHERE datname = 'panel_demo_20261025';") != 'panel_demo_tp':
        raise RuntimeError('La base existente no pertenece al entorno de muestra; no se modifica')
    connection = psycopg.connect(host=env['POSTGRES_HOST'], port=int(env['POSTGRES_PORT']), dbname=env['POSTGRES_DB'], user=env['POSTGRES_USER'], password=env['POSTGRES_PASSWORD'])
    with connection as conn:
        # Solo DDL del esquema canónico, sin el fixture con TRUNCATE del repositorio.
        conn.execute((WORKSPACE / 'APIAdmin' / 'FastApi' / 'postgre.sql').read_text(encoding='utf-8-sig'))
        conn.execute((WORKSPACE / 'APIAdmin' / 'FastApi' / 'indexes.sql').read_text(encoding='utf-8-sig'))
        account = data['superadmin']
        existing = conn.execute('SELECT username, password_hash FROM admin_users WHERE rol = %s', ('SUPERADMIN',)).fetchone()
        if existing:
            if existing[0] != account['username']:
                raise RuntimeError('Ya existe un SUPERADMIN diferente en la base de muestra; no se modifica')
            data['access_needs_update'] = not bcrypt.checkpw(account['password'].encode(), existing[1].encode())
        else:
            conn.execute('INSERT INTO admin_users (username,email,password_hash,rol) VALUES (%s,%s,%s,%s)', (account['username'], 'superadmin_demo@example.test', bcrypt.hashpw(account['password'].encode(), bcrypt.gensalt()).decode(), 'SUPERADMIN'))
        now = datetime.now(ZoneInfo('America/Argentina/Buenos_Aires'))
        genders = ['Hombre'] * 4 + ['Mujer'] * 3 + ['No binario', None, None]
        ages = [18, 20, 22, 24, 26, 28, 30, None, None, None]
        for index, (gender, age) in enumerate(zip(genders, ages), 1):
            user = f'muestra_usuario_{index:02d}'
            timestamp = int((now - timedelta(days=index * 5)).timestamp() * 1000)
            conn.execute('INSERT INTO dim_users (user_id,display_name,email,gender,age,country,device,registered_at) VALUES (%s,%s,%s,%s,%s,%s,%s,%s) ON CONFLICT (user_id) DO NOTHING', (user, f'Usuario de muestra {index}', f'muestra{index}@example.test', gender, age, 'Argentina' if index < 8 else 'Chile', 'Dispositivo de muestra', timestamp))
            if index <= 7:
                conn.execute('INSERT INTO fact_user_activity (user_id,activity_date) VALUES (%s,%s) ON CONFLICT DO NOTHING', (user, (now.date() - timedelta(days=0 if index < 5 else 2)).isoformat()))
            for task in range(1, 4):
                status = 'completed' if (index + task) % 2 else 'in_progress'
                conn.execute('INSERT INTO fact_tasks (user_id,task_id,title,status,created_at) VALUES (%s,%s,%s,%s,%s) ON CONFLICT (user_id,task_id) DO NOTHING', (user, f'muestra_tarea_{task}', f'Tarea de muestra {task}', status, timestamp))
        for index, (label, minutes) in enumerate([('Estudio — muestra', 55), ('Lectura — muestra', 40), ('Video — muestra', 30), ('Música — muestra', 20), ('Mensajería — muestra', 10), ('Otra app — muestra', 5)], 1):
            conn.execute('INSERT INTO fact_app_usage (user_id,usage_date,package_name,app_label,minutes_used) VALUES (%s,%s,%s,%s,%s) ON CONFLICT DO NOTHING', ('muestra_usuario_01', now.date().isoformat(), f'muestra.app.{index}', label, minutes))
        summary = {table: conn.execute(f'SELECT COUNT(*) FROM {table}').fetchone()[0] for table in ['dim_users', 'fact_tasks', 'fact_app_usage', 'admin_users']}
    access = LOCAL / 'ACCESO_LOCAL.txt'
    CONFIG.write_text(json.dumps(data, indent=2), encoding='utf-8')
    password_line = 'Contraseña: cambió desde el panel; usar la que elegiste o ejecutar el paso ActualizarAcceso' if data.get('access_needs_update') else f"Contraseña: {data['superadmin']['password']}"
    access.write_text(f"SOLO PARA LA MUESTRA LOCAL. NO VERSIONAR.\nPanel: http://127.0.0.1:5173\nUsuario: {data['superadmin']['username']}\n{password_line}\nBase: panel_demo_20261025 (datos de muestra identificados)\n", encoding='utf-8')
    access.chmod(0o600)
    print(json.dumps({'base': env['POSTGRES_DB'], 'datos': 'muestra identificada, no Firebase', 'conteos': summary, 'acceso': 'FrontAdmin/.tools/demo-local/ACCESO_LOCAL.txt'}, ensure_ascii=False))
    if data.get('access_needs_update'):
        print('La contraseña del SUPERADMIN cambió; se conserva la elegida en el panel. Para actualizar el archivo local de acceso, ejecutar -Paso ActualizarAcceso.')


if __name__ == '__main__':
    main()
