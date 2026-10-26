"""Inicia la API real con configuración exclusiva de muestra; no cambia el .env original."""
import os
import sys
sys.dont_write_bytecode = True
from common import LOCAL, configure_api

if __name__ == '__main__':
    configure_api()
    import uvicorn
    pid = LOCAL / 'api.pid'
    pid.write_text(str(os.getpid()), encoding='utf-8')
    try:
        uvicorn.run('app.main:app', host='0.0.0.0', port=8000, log_level='warning', access_log=False)
    finally:
        pid.unlink(missing_ok=True)
