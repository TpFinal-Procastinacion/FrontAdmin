# Verificación real de promedios de tareas y país

**Revisión local: 25–26/10/2026. Responsable de ejecución: Codex, por solicitud del usuario.**
`contractRevision`: `P3-tareas-P10-20261026`. Cambios locales sin commit nuevo; backend identificado por SHA-256:

| Archivo en `APIAdmin/FastApi/service` | `backendRevision` SHA-256 |
|---|---|
| `app/services/analytics_service.py` | `84c7b4f1462bb8f4542f44b639c5d2b6046a9f1a28325b02d0bb33d9b2295231` |
| `app/repositories/analytics_repository.py` | `285d1ab3594c864767d28d996092bd13c94c378dd49427eb8cf9c6c427bed6af` |

Se probó el código real con PostgreSQL 16, Redis 7 y HTTP a una API en el puerto 8001. La matriz usa la base identificada `panel_contract_analytics_20261025` y Redis DB14. La muestra sigue en `panel_demo_20261025` y Redis DB13. Se compararon sus filas y cuentas antes/después y no se modificaron, incluida la contraseña elegida por el usuario.

## Promedios de tareas

El SQL local ya divide por `COUNT(dim_users)`, incluidos quienes no tienen tareas. Se comprobó con **cinco usuarios, cuatro sin tareas**, y tres tareas del restante:

| Caso | Total | Completadas | No completadas |
|---|---:|---:|---:|
| 2 completed + 1 in_progress / 5 usuarios | 0,6 | 0,4 | 0,2 |
| 5 usuarios, ninguna tarea | 0 | 0 | 0 |
| Ningún usuario ni tarea | null | null | null |
| Caso inicial + 1 tarea con status NULL | 0,8 | 0,4 | 0,2 |

Se consultó cada combinación repetidamente con dos cuentas autenticadas, caché inicialmente vacía y luego poblada, verificando el eco `status_filter`. NULL cuenta en el total y no satisface ninguno de los filtros SQL. La UI distingue cero de falta de datos y conserva TC1 al cambiar o fallar TC2.

Claves nuevas: `admin:analytics:tasks:v2:{average|completed-average|not-completed-average}`. La matriz inserta valores incompatibles en las claves antiguas y comprueba que no se leen. También modifica SQL después de consultar: antes de invalidar conserva el valor cacheado; después de invalidar obtiene el nuevo resultado, demostrando HIT real.

**Decisión:** P3 cerrado para **TC1 y TC2** en esta revisión local. No acredita promedios de desafíos, cuyo modelo y datos individuales siguen pendientes.

<a id="usuarios-por-pais"></a>

## Usuarios por país

Se corrigió `country.lower()`/`country:global`: Redis usa `admin:analytics:country:v2:all` para la distribución global y `admin:analytics:country:v2:filter:<SHA256 del texto UTF-8 exacto>` para filtros. `None`, cadena vacía, mayúsculas, tildes y espacios tienen identidades distintas. No reutiliza claves antiguas; el patrón ETL `admin:analytics:*` sigue invalidándolas.

Matriz real aprobada:

- `Argentina`/`argentina`, `Global`/`global`, `Perú`/`Peru`, ` Chile ` y `country=` vacío.
- Global después de cada filtro, orden inverso y dos clientes intercalados dentro del TTL.
- Nueve claves independientes con TTL positivo; una respuesta incorrecta en la antigua clave global no contamina las nuevas.
- Referencia de 10 usuarios: Argentina 5, Chile 2, país ausente 3. Elegir Chile devuelve **2 usuarios y 20 % global**, no 100 %.
- País inexistente y población vacía: arreglos vacíos válidos.
- HIT real conservando el resultado previo a un cambio SQL; tras invalidar obtiene 4 usuarios de Chile y 80 %.

**Decisión:** P10 cerrado y DD3 habilitada deliberadamente. El adapter es una defensa adicional; la evidencia que cierra el gate es HTTP/SQL/Redis. El selector conserva el texto exacto y excluye ausentes/vacíos. Se reintenta el recurso filtrado sin repetir el global. No se amplía E6: la regla contractual de redondeo de país sigue `unconfirmed`, sin inventar un umbral cuando el porcentaje es cero.

## Repetición y resultados

Desde `FrontAdmin` en esta PC:

```powershell
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso VerificarAnaliticas
powershell.exe -NoProfile -ExecutionPolicy Bypass -File .\scripts\demo.ps1 -Paso Pruebas
```

- Matriz aislada: **193 comprobaciones correctas, 0 fallidas**. Informe privado: `.tools/demo-local/analytics-gates.json`, con hashes y detalle por caso.
- Muestra API8000/frontend5173: **40 comprobaciones HTTP**, **15 pruebas de integración real correctas**, 4 omitidas por sus condiciones (base vacía, caché controlada de otras métricas o corte de red). La matriz P3/P10 se ejecutó separadamente y no tiene omisiones.
- Backend: **55 pruebas correctas**, 2 de otro fixture PostgreSQL excluidas. Las dos regresiones de país fallaban antes de corregir las claves y pasan después.
- Navegador real: TC1 **3**, TC2 completadas/no completadas **1,5**; Argentina **7 / 70 %**, Chile **3 / 30 %**. Se eligió Chile y luego Todos los países, conservando el denominador global.
- Frontend: **644 pruebas correctas, 0 fallidas**, incluidos adapters, controles, errores, respuestas obsoletas y accesibilidad; typecheck, build y lint verificados. Informe `.tools/demo-local/frontend-analytics-verified.json`. MSW no se presenta como prueba de persistencia real.

La extracción **desde Firebase original no se verificó**: falta acceso autorizado. Esta evidencia habilita el código con datos controlados y persistencia real. Para el entorno original: [guía Linux](puesta-en-marcha-linux.md). [Métricas todavía bloqueadas](analiticas-no-disponibles.md).
