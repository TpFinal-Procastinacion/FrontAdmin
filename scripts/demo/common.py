"""Configuración exclusiva de la muestra local. No lee ni modifica credenciales del proyecto original."""
import json
import os
from pathlib import Path

FRONT = Path(__file__).resolve().parents[2]
WORKSPACE = FRONT.parent
LOCAL = FRONT / '.tools' / 'demo-local'
CONFIG = LOCAL / 'config.json'
SERVICE = WORKSPACE / 'APIAdmin' / 'FastApi' / 'service'


def load_config():
    data = json.loads(CONFIG.read_text(encoding='utf-8'))
    env = data['env']
    if data.get('instance') != 'tp-procras-local-demo-v1' or env.get('POSTGRES_DB') != 'panel_demo_20261025' or env.get('POSTGRES_HOST') != '127.0.0.1' or env.get('POSTGRES_USER') != 'panel_demo_tp':
        raise RuntimeError('La configuración no corresponde al entorno aislado de muestra')
    return data


def configure_api():
    data = load_config()
    os.environ.update(data['env'])
    os.chdir(SERVICE)
    import sys
    sys.path.insert(0, str(SERVICE))
    return data
