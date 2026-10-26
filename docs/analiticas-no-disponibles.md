# Analíticas que todavía aparecen “No disponibles”

Estado del código de **26/10/2026**, después de habilitar los promedios de tareas y país. Hay **seis bloques pendientes**. El frontend los bloquea deliberadamente y no solicita sus endpoints: un valor con forma válida podría representar una fórmula incorrecta o datos que el origen todavía no registra.

## Lista y causa de cada una

1. **Tiempo de pantalla por rango de edad — M3, spec 002.**
   - **Por qué:** la API hace `AVG(minutes_used)` por registro de aplicación/día. El contrato pide sumar primero las apps de cada usuario/día, calcular el promedio de sus días registrados y después promediar entre usuarios con igual peso. Son resultados distintos.
   - **Qué falta:** corregir esa consulta y verificar el caso de referencia, usuarios sin días y caché fría/caliente. Gate **P2**. No se resuelve cargando más datos ni cambiando el diseño.

2. **Registros por mes de alta — M5, spec 002.**
   - **Por qué:** el cálculo recibe la zona horaria, pero la clave Redis no la incluye. Consultas desde distintas zonas pueden compartir una respuesta cuyos límites y conteos corresponden a otro calendario. También queda pendiente cerrar el acuerdo temporal de la visualización **C-M5**.
   - **Qué falta:** aislar las claves por zona y límites relevantes y probar registros cerca de cambios de día/mes con clientes intercalados y caché poblada. Gate **P7**, más validación del contrato temporal.

3. **Competencias — TC4, spec 003.**
   - **Por qué:** `fact_challenges` mezcla la idea de una competencia grupal con el progreso de un usuario. En Firestore hay definiciones de desafíos bajo grupos; el ETL actual las descarta porque no satisfacen el modelo por usuario. Contar esa tabla vacía como “0 competencias” ocultaría una falta de carga/modelado.
   - **Qué falta:** definir la identidad de la competencia o instancia grupal, separarla de las participaciones, cargarla y verificar que se cuente una vez. Gates **P4/E4**. La cantidad de competencias puede resolverse sin esperar todo el progreso individual si ese modelo y conteo quedan definidos.

4. **Competencias en las que participa cada usuario (promedio) — TC5, spec 003.**
   - **Por qué:** no hay una relación individual de participación de desafíos validada y cargada. Pertenecer a un grupo no demuestra participar en cada desafío de ese grupo.
   - **Qué falta:** resolver el modelo de TC4, acordar y registrar participación individual, cargarla desde el origen y dividir por todos los usuarios de la población, incluidos quienes no participan. Gates **P4/E4/E2**, más validación específica de **P3** para desafíos. La evidencia nueva de P3 para tareas no verifica automáticamente desafíos.

5. **Desafíos completados por usuario (promedio) — TC6, spec 003.**
   - **Por qué:** el origen no aporta todavía una evidencia individual de finalización suficiente para este reporte. El estado final del desafío grupal no significa que cada integrante lo haya completado.
   - **Qué falta:** acordar la finalización individual, persistirla, adaptar ETL/API y comprobar el divisor completo. Gates **P4/E4/E3**, más validación de **P3** para esa métrica.

6. **Usuarios por marca de dispositivo — DD4, spec 004.**
   - **Por qué:** solo se sincroniza un texto de dispositivo/modelo/plataforma. `/devices` no es un reporte de marcas. No corresponde deducir “Samsung”, “Motorola”, etc. con coincidencias de texto.
   - **Qué falta:** registrar un campo de fabricante/marca en la app/Firebase, llevarlo al modelo y ETL y definir una respuesta de API por marca con población y porcentajes claros. Gate **P5**.

## Métricas que ya quedaron habilitadas

- **TC1:** promedio de tareas registradas por usuario.
- **TC2:** promedio de tareas completadas o no completadas por usuario, con filtro independiente.
- **DD3:** usuarios por país, distribución global y filtro exacto; el porcentaje filtrado mantiene el total global como denominador.

Se comprobaron con HTTP, PostgreSQL y Redis reales en una base aislada: usuarios sin tareas, base vacía, consultas repetidas y colisiones de país entre mayúsculas, tildes, espacios, `Global`/`global` y filtro vacío. Se corrigieron las claves Redis de país y se versionaron las claves de promedios para evitar valores anteriores. [Evidencia y comandos](verificacion-tareas-pais.md).

Los valores `3` y `1,5`, Argentina `70 %` y Chile `30 %` pertenecen a **la muestra local**. En la base original cambian según lo sincronizado de Firebase. Llevar las correcciones actuales de **APIAdmin/FastApi y FrontAdmin** al Linux donde se ejecute el proyecto.

## Cómo distinguir los mensajes al probar

| Mensaje | Significado |
|---|---|
| “No disponible por ahora” | Pendiente explícito de fórmula/modelo/contrato; el bloque está deshabilitado |
| “Sin datos para calcular…” | Métrica habilitada con población insuficiente; por ejemplo, no hay usuarios para dividir |
| `0` | Resultado numérico válido; por ejemplo, existen usuarios pero ninguna tarea |
| “Todavía no hay usuarios sincronizados” | La distribución habilitada respondió vacía; revisar la carga si se esperaban usuarios |
| “No se pudo conectar” / error / Reintentar | Falló una consulta o respuesta; revisar el servicio, permisos o conexión |

**Pendiente transversal:** el ETL puede descartar el usuario completo por una edad inválida (**P11**). Afecta la población de las métricas habilitadas; por eso se habla de usuarios **sincronizados**, no de todos los documentos de Firebase. También falta comprobar la extracción con una credencial autorizada del proyecto original. Ninguno de estos puntos se arregla habilitando flags en el frontend.

Para la muestra: mostrar lo habilitado y explicar estos seis pendientes con su causa. No hace falta resolver el diseño para comprobar las conexiones. [Guía del proyecto original en Linux](puesta-en-marcha-linux.md).
