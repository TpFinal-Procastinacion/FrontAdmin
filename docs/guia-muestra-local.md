# Levantar y mostrar el sistema desde esta PC

Preparado y comprobado el **25 de octubre de 2026**, para la muestra del 26 de octubre.

## Qué está funcionando

```text
Navegador → React/Vite en Windows → FastAPI en Ubuntu/WSL → PostgreSQL
                                                       ↘ Redis
```

La API y las bases son reales. La base `panel_demo_20261025` contiene **datos de muestra identificados**, independientes de las credenciales y de la base originales. Firebase no se está leyendo: no apareció su credencial en esta PC y el usuario no tiene acceso a la otra computadora ni al proyecto original. Por tanto, esta muestra prueba el panel y la integración con la API/SQL/Redis; no certifica la extracción desde Firebase.

Ahora ya está levantado. Para entrar, abrir **http://127.0.0.1:5173** y consultar las credenciales locales en [.tools/demo-local/ACCESO_LOCAL.txt](../.tools/demo-local/ACCESO_LOCAL.txt). No publicar ese archivo ni `config.json`: están ignorados por Git.

## Cómo repetir el arranque mañana

Usar **dos ventanas de PowerShell**. Los comandos siguientes son para esta PC, que ya tiene Ubuntu, PostgreSQL, Redis y el entorno Python preparados.

### Ventana 1: servicios y API

```powershell
cd "C:\Users\Silvia\Desktop\Mirko 2026\tp procras\FrontAdmin"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Preparar
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Api
```

`Preparar` crea la base y la cuenta únicamente si faltan; agrega los registros de muestra sin truncar tablas ni cambiar contraseñas existentes. Se puede repetir: los registros con la misma clave no se duplican. Actualiza también las actividades de muestra para el día de la demostración. `Api` asegura que PostgreSQL y Redis estén iniciados y deja FastAPI atendiendo en el puerto 8000. **Dejar esta ventana abierta**.

El entorno Python está en `/opt/tp-procras-demo/venv` dentro de Ubuntu. El `.venv` copiado del proyecto no era ejecutable en esta PC; se conservó sin reemplazarlo. Los `.env` originales tampoco se modificaron.

### Ventana 2: frontend

```powershell
cd "C:\Users\Silvia\Desktop\Mirko 2026\tp procras\FrontAdmin"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Frontend
```

Esperar el mensaje de Vite con `http://127.0.0.1:5173/`. **Dejar esta ventana abierta** y abrir esa dirección. El script define `VITE_API_BASE_URL` para ese proceso; no necesita editar un `.env`.

`ExecutionPolicy Bypass` se aplica solo al proceso que ejecuta el script; no cambia la política permanente del equipo.

### Comprobar que todo está arriba

En una tercera ventana, desde la misma carpeta:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Estado
```

Resultados esperados:

```text
http://127.0.0.1:8000/health -> 200
http://127.0.0.1:5173 -> 200
127.0.0.1:5432 - accepting connections
PONG
```

En Ubuntu/WSL, los servicios pueden necesitar unos segundos de recuperación después de apagar la PC. Esperar a que PostgreSQL acepte conexiones. Mantener la ventana de la API abierta mientras se usa el panel.

### Detener

- Pulsar **Ctrl+C** en la ventana del frontend y luego en la de la API.
- Para detener específicamente la API de muestra iniciada por el asistente o por estos scripts:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso DetenerApi
```

Ese comando comprueba que el PID pertenece al script de esta muestra. No elimina la base ni detiene otras aplicaciones. No hace falta borrar volúmenes, reinstalar paquetes ni usar `wsl --shutdown`.

Si aparece “port already in use”, el servidor probablemente ya está abierto en otra ventana. Comprobar `Estado` antes de iniciarlo por segunda vez.

## Recorrido sugerido de 5–8 minutos

1. **Ingreso:** entrar con la cuenta SUPERADMIN local. Explicar que los administradores del panel se autentican contra la API y están separados de los usuarios de la app.
2. **Dashboard:** mostrar usuarios registrados, activos por total/día/semana/mes, top de apps, promedios y tareas por estado, edad, género y país. Cambiar completadas/no completadas, elegir Chile y volver a Todos los países.
3. **Datos esperados:** 10 usuarios; 7 activos en total; 4 activos el día preparado; 30 tareas, 15 completadas y 15 en progreso; edad promedio de 24 años. Género: 40 % Hombre, 30 % Mujer, 10 % No binario y 20 % sin dato. Los nombres de apps indican que son de muestra.
4. **Promedios y país:** TC1 = 3 tareas por usuario; TC2 = 1,5 completadas o no completadas por usuario; Argentina 7 (70 %), Chile 3 (30 %). El porcentaje filtrado conserva el total global. Quedan seis bloques pendientes: M3/M5, TC4–TC6 y marca. Ver [motivos](analiticas-no-disponibles.md) y [evidencia P3/P10](verificacion-tareas-pais.md).
5. **Administradores:** Nueva cuenta → crear `muestra_operador` con una contraseña elegida por vos; Gestionar → editar email; desactivar y reactivar leyendo el aviso de sesiones. Mostrar Eliminar… → Cancelar. Si se elimina, hacerlo solo sobre la cuenta creada para la muestra.
6. **Rol Admin:** cerrar sesión e ingresar con `muestra_operador`, si sigue activa. Mostrar el dashboard y Mi perfil; la sección Administradores no debe aparecer y el acceso directo a esa ruta debe ser rechazado.
7. **Perfil:** guardar un email propio. El cambio de contraseña pide la actual y, si se confirma, cierra la sesión local. Para la muestra conviene probarlo con la cuenta Admin descartable, preservando el acceso SUPERADMIN del archivo local.
8. **Cierre:** cerrar sesión y demostrar que las rutas protegidas vuelven al ingreso.

Desactivar, eliminar o restablecer una contraseña no revoca inmediatamente las sesiones ya emitidas en el backend actual. El panel advierte esta limitación. No prometer un corte instantáneo de las consultas.

## Pruebas reales ejecutadas

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Pruebas
```

Este comando comprueba la identidad del entorno local antes de habilitar cambios. Crea cuentas con prefijo único por corrida y limpia únicamente esos objetivos tras revalidar nombre y rol. No elimina cuentas preexistentes ni al SUPERADMIN.

Evidencia guardada localmente, ignorada por Git:

- `.tools/demo-local/http-real.json`: comprobaciones HTTP, roles, filtros, CORS, CRUD y limpieza.
- `.tools/demo-local/vitest-real.json` y `vitest-real.log`: suite existente contra la API real.
- `.tools/demo-local/summary.json`: resumen sin credenciales.

Resultado después de la corrección del backend: **34 comprobaciones HTTP aprobadas; 15 pruebas de integración reales aprobadas; 4 omitidas**. Se omitieron las que requieren base sin edades/usuarios, caché fría controlada o interrupción deliberada de la red. No se presentan como ejecutadas. La regresión del backend pasó con **53 pruebas**, excluyendo los 2 casos marcados `postgres` que esperan un fixture distinto de la base de muestra.

La primera corrida detectó PE-1: los errores 422 reflejaban la entrada de contraseña. Se corrigió en `APIAdmin/FastApi/service/app/main.py`: ahora conserva `loc`/`type` y elimina `input`/`msg`/`ctx` de las validaciones. Se añadieron tres pruebas que fallaron antes y pasaron después. También se aisló el repositorio de autenticación en los tests sin PostgreSQL para evitar conexiones accidentales a su base ficticia. No se cambiaron las reglas de autenticación del producto.

El usuario confirmó que ingresó desde el navegador y vio el dashboard de muestra, con las llamadas a la API real. Esto complementa los preflight HTTP para GET/POST/PATCH/DELETE; no sustituye todas las revisiones visuales, lector de pantalla o pruebas de recuperación de red.

## Qué falta para Firebase

El ETL canónico está en `ETL_Admin/Analitycs/service`. Su configuración espera `FIREBASE_CREDENTIALS_PATH`; por defecto busca `firebaseAccount.json`. Se encontraron referencias al archivo en la documentación y `.gitignore`, pero no una clave de servicio válida en los archivos revisados.

Para conectar el origen original, se necesita que su responsable conceda acceso o proporcione una credencial autorizada. Otra opción para una demostración futura es un Firebase propio con colecciones de prueba que respeten el esquema del ETL. No se obtiene la clave privada a partir de `google-services.json` ni del código. Guardar el JSON privado fuera de Git y nunca pegar su contenido en el chat.

No se ejecutó el ETL contra Firebase ni se afirma que los datos locales provengan de él.

## Preparación inicial ya realizada en este equipo

Dentro de Ubuntu se instalaron PostgreSQL 16, Redis 7 y soporte de venv. El entorno `/opt/tp-procras-demo/venv` se creó con Python 3.12 y las versiones declaradas en `APIAdmin/FastApi/service/requirements.txt`. No hace falta repetir la instalación para cada muestra.

La configuración privada está en `.tools/demo-local/config.json`; la API la carga solo para este entorno. PostgreSQL usa la base `panel_demo_20261025` y el rol `panel_demo_tp`; Redis usa su base lógica 13. No publicar el contenido de esos archivos. Conservarlos para mantener el acceso local ya creado.

### Si cambiaste la contraseña del SUPERADMIN desde el panel

La contraseña elegida se conserva: Preparar no la restablece. El archivo de acceso generado puede quedar desactualizado. Para guardar de nuevo el acceso local y poder repetir la suite real, con la API encendida ejecutar:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso ActualizarAcceso
```

La terminal pide la contraseña **actual** sin mostrarla. Verifica el login contra la API local antes de actualizar los archivos privados. No cambia la contraseña de la base ni requiere compartirla en el chat. Si no recordás la contraseña, no se hace un restablecimiento automático.
