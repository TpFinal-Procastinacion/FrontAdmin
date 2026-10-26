"""Detiene únicamente la API iniciada por estos scripts, tras comprobar su identidad."""
import os
import signal
import time
from common import FRONT, LOCAL

pidfile = LOCAL / 'api.pid'
if not pidfile.exists():
    print('No hay PID de API de muestra')
else:
    pid = int(pidfile.read_text())
    process = f'/proc/{pid}/cmdline'
    if os.path.exists(process):
        args = open(process, 'rb').read().decode().split('\0')
        expected = str(FRONT / 'scripts' / 'demo' / 'api.py')
        if expected not in args:
            raise RuntimeError('El PID no pertenece a esta muestra; no se detiene')
        os.kill(pid, signal.SIGINT)
        for _ in range(50):
            if not os.path.exists(process):
                break
            time.sleep(.1)
        print('API de muestra detenida')
