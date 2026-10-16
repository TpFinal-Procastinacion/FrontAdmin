# Cómo terminar las verificaciones de 002

Hay dos niveles: pruebas del frontend con respuestas simuladas y pruebas contra FastApi real.
Las primeras permiten encontrar problemas de interfaz; las segundas verifican integración y
los cálculos del backend. No se habilitan M3/M5 solo porque pasen las pruebas simuladas.

## 1. Lo que podés ejecutar ahora, sin FastApi

Con Node/npm instalados, desde FrontAdmin:

```powershell
npm ci
npm run typecheck
npm run lint
npm run build
npm test -- --run
node scripts/verify-dashboard-browser.mjs
```

El último comando abre Chrome sin ventana visible, levanta servidores temporales y usa una
API simulada. No requiere cuenta real ni modifica tu backend. Prueba 320/768/1280 px, teclado,
pérdida de conexión y logout; guarda capturas e informe en `.tools/qa-002-<fecha>/` y apaga
los procesos que creó. Si Chrome está en otra carpeta o usás Edge:

```powershell
$env:CHROME_PATH = 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe'
node scripts/verify-dashboard-browser.mjs
```

En esta sesión hay un Node portable local. Si `node`/`npm` no están en PATH, podés usarlo
solo para la terminal actual antes de los comandos:

```powershell
$env:PATH = (Join-Path (Get-Location) '.tools/node-v24.14.0-win-x64') + ';' + $env:PATH
```

Una ejecución correcta devuelve código 0 e ítems con `passed: true`. Un fallo debe revisarse:
puede ser del frontend, del navegador o del script de prueba. Esto no certifica el cálculo
de FastApi ni el comportamiento de un lector de pantalla.

## 2. Qué necesitamos cuando esté disponible FastApi

1. La carpeta del backend y el comando con que lo ejecutás, o su URL en QA.
2. Una cuenta activa `Admin` y otra `SUPERADMIN`, ambas con perfil en `/admins/me`.
   Las contraseñas se escriben en el login del navegador; no se registran en la evidencia.
3. Datos de QA conocidos: una población con datos, otra sin usuarios y actividad en períodos
   conocidos. El responsable de API/QA prepara esos datos; no se ejecuta SQL desde el panel.
4. CORS habilitado para el origen exacto del frontend. Si usás `npm run dev`, normalmente
   es `http://localhost:5173`. La API debe admitir GET/POST y los headers Authorization,
   Content-Type y X-Client-Timezone. La respuesta correcta fuera del navegador no prueba CORS.

Configurar `VITE_API_BASE_URL` en `.env` con esa URL y ejecutar `npm run dev`. Reiniciar Vite
si cambiás `.env`. Si el login no conecta, revisar primero FastApi y CORS antes de continuar.

## 3. T073 y T076: recorrido y resultado esperado

En Chrome/Edge, F12 abre las herramientas de desarrollo. El modo de dispositivo permite fijar
el ancho; en Network/Red se inspeccionan solicitudes y respuestas, y se puede elegir Offline.

| Paso | Qué hacer | Qué debe pasar |
|---|---|---|
| 1 | Ingresar con cada rol. | Ambos ven registrados, activos y top 5. M3/M5 siguen no disponibles y no emiten requests. |
| 2 | En Red, abrir users/total y comparar su JSON con la tarjeta. | Mismo conteo. Cero se muestra como 0 con su explicación. No exigir 5 si la base real tiene otro total. |
| 3 | Cambiar M2 a Día, Semana y Mes. Inspeccionar period/period_key. | Día YYYY-MM-DD, semana año ISO y dos dígitos sin W, mes YYYY-MM. Total omite period_key. |
| 4 | Elegir 02/01/2026 en Semana. Después elegir otra fecha de esa misma semana. | Clave 2026-01 y rótulo 29/12/2025–04/01/2026. Cambiar solo la fecha dentro de la semana no duplica la consulta. |
| 5 | Vaciar la fecha o intentar un período futuro. Pulsar Actualizar. | Error junto al campo, sin request de ese filtro. Los otros bloques se actualizan. Un resultado anterior, si existe, mantiene su período explícito. |
| 6 | Comparar top 5 con su JSON y con la tabla. | Mismas parejas y orden, nombres completos, etiquetas repetidas separadas, cero válido y decimales en español. |
| 7 | Pulsar Actualizar. | Una consulta nueva por bloque habilitado, usando sus filtros actuales. Cada uno termina de forma independiente. |
| 8 | Después de obtener datos, activar Offline y pulsar Actualizar. | Datos de la misma selección con aviso de desactualización y hora anterior; la sesión sigue abierta. |
| 9 | Volver Online y pulsar Reintentar en un bloque. | Solo ese bloque repite la consulta y se recupera. |
| 10 | Recargar. | Se verifica la sesión y se consultan nuevamente las analíticas; no se recuperan resultados guardados del navegador. |
| 11 | Cerrar sesión y usar Atrás. | No aparecen resultados privados y se eliminó frontadmin.session.v1. |
| 12 | Repetir con base QA sin usuarios. | M1/M2 muestran 0 y M4 vacío con hora propia. Errores o campos inválidos nunca se convierten en 0. |
| 13 | Revisar a 320, 768 y 1280 px, incluyendo nombres largos. | Sin scroll horizontal de página, recortes de nombres/valores ni controles inaccesibles. Menú compacto bajo 768 px. |
| 14 | Usar solo Tab, Shift+Tab, Enter y Escape. | Foco visible y orden lógico. Menú abre con teclado; Escape cierra y devuelve foco. Actualizar, selector, calendario y Reintentar se operan. |
| 15 | Usar el lector de pantalla que tengas disponible. | Identifica las cinco regiones, etiquetas, errores y tabla con encabezados. Anuncia cambios sin perder el foco; las barras no duplican la lectura de la tabla. |
| 16 | En Application/Aplicación revisar storage y en Console revisar mensajes. | Solo se permite la sesión 001 en sessionStorage; sin analíticas persistidas, sin contraseñas/tokens en consola ni URLs. |

Para errores 403/422/5xx, respuestas inválidas y carreras, ya hay pruebas automatizadas con MSW.
No provoques esos errores alterando una base real. QA puede proporcionar un entorno controlado
si se necesita repetirlos en navegador. Un 403 debe conservar la sesión; un 401 debe cerrarla.

## 4. T061–T069: antes de implementar y habilitar M3

El responsable del backend debe verificar/corregir la fórmula de P2. Fixture de QA de la spec:

- Ana, 12 años: día 1, dos apps con 40 + 20 = 60 minutos; día 2, 40 minutos. Promedio: 50.
- Bruno, 14 años: cuatro días de 120, 100, 80 y 100 minutos. Promedio: 100.
- Carla, 11 años, sin días: excluida. Usuarios fuera del rango o sin edad: excluidos.

Para 10–15, la API real debe devolver **75**: `(50 + 100) / 2`, tanto en consulta inicial
como repetida con caché del servidor. No son correctos 83,3; 71,4 ni 62,5. En casos separados
verificar edades en ambos extremos, deduplicación usuario-día-app, null cuando no haya población
con días y 0 cuando sí haya uso registrado con total cero. No imputar días ausentes como cero.

Registrar commit del backend, revisión del contrato y respuestas de QA. Con esa evidencia se
ejecuta T061 y después se implementan adaptador, controles de edad, integración, pruebas y
habilitación T062–T068. T069 repite los casos contra la API real con el bloque habilitado.

## 5. T043–T051: antes de implementar y habilitar M5

Necesitamos resolver dos puntos en el backend/contrato:

- **P7:** el resultado guardado por el servidor debe distinguir la zona horaria. Usar dos
  sesiones A/B con zonas distintas y datos cerca de los límites que den resultados diferentes.
  Consultar el mismo período A→B y B→A; ambos deben recibir el resultado esperado para su zona,
  también cuando el servidor reutiliza resultados. Cambiar headers a mano en el panel no
  sustituye dos sesiones correctamente inicializadas con sus zonas.
- **C-M5:** confirmar si se conserva la regla documentada: all incluye hoy; los períodos acotados
  terminan en hoy a las 00:00 inclusive. Confirmar también si los meses se agrupan en UTC o en
  la zona local. Es una decisión de producto/contrato; el frontend no debe elegirla por su cuenta.

Registrar revisión, decisión y evidencia. Con eso se ejecuta T043 y después se implementan
adaptador, selector, gráfico mensual, integración y habilitación T044–T050. T051 verifica
los cinco períodos, límites y zonas con la API real. La limpieza/preparación de caché la hace QA/API.

## 6. Cómo registrar una prueba

Anotar fecha, navegador, versión del frontend/backend, rol, zona, datos de QA y filtros.
Por caso: esperado, observado y OK/FALLO; adjuntar captura o respuesta sin credenciales.
Si falla, indicar pasos para repetirlo. Registrar los resultados en quickstart.md y marcar
una tarea solo cuando se haya completado todo lo que pide.

T078 es cierre documental: la cobertura ya está en quickstart.md. El checklist de calidad
se conserva bajo las reglas de la skill speckit-implement; no equivale a una prueba funcional.
