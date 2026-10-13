<!--
Sync Impact Report
===================
Version change: 0.2.0 → 0.2.1 (borrador, NO ratificado; PATCH: aclaraciones)
Modified sections (0.2.1, 2026-10-13):
  - Documentos y jerarquía: rutas reales de los resúmenes (`Analitycs/ResumenAnaliticas.md`,
    `APIAdmin/ResumenApi.md`) y backend objetivo `APIAdmin/FastApi`.
  - Alcance, Stack y Estado: descripción del repositorio actualizada (Spec Kit instalado; prototipo
    movido a `prototypes/legacy/`).
  - Sin cambios en principios ni decisiones. Propuesta del solicitante del módulo; la aprobación
    de 2 integrantes que pide Governance sigue pendiente.
Previous change: 0.1.0 → 0.2.0
Modified principles:
  - VI. Datos Sincronizados y Comportamiento sin Conexión: la propuesta de degradación pasa a
    [Confirmado] (decisión del usuario, 2026-10-13, spec 002 Q3), con eliminación al cambiar de
    administrador y regla de no mostrar resultados de otro filtro; se distinguen TTL de caché,
    frecuencia del ETL y hora de consulta.
  - VII. Diseño: mensajes de la UI comprensibles, sin nombres de módulos ni detalles de caché.
Added sections:
  - Documentos y jerarquía
  - Core Principles (I–VIII)
  - Alcance, Stack y Estado de las Decisiones
  - Contratos Pendientes con APIAdmin (ahora incluye P2 y P7, sin aplicar)
  - Alineación Documental con la Constitución General
  - Governance
Removed sections: N/A
Templates requiring updates:
  - .specify/templates/* ✅ Spec Kit instalado en FrontAdmin (v1.1.3.dev0, scripts solo Bash);
    plan/spec/tasks deben seguir incluyendo Constitution Check, área C y comportamiento sin conexión.
Follow-up TODOs:
  - TODO(RATIFICATION_DATE): sin ratificación real por escrito del equipo.
  - TODO(ROOT_ALIGNMENT): precisar en la Constitución General el alcance de Firebase (ver sección
    "Alineación Documental"). No se modifica la raíz en esta tarea.
  - TODO(CONTRATOS): completar los contratos pendientes antes de /plan de analíticas (P2 y P7
    siguen sin aplicarse en APIAdmin).
-->

# Constitución de Módulo — FrontAdmin (Panel Admin Web) Constitution

> **Estado: BORRADOR.** No ratificado por el equipo. No debe leerse como acuerdo del equipo
> completo mientras no conste por escrito.
>
> **Basada en Constitución General v1.0.0.** **Área de propiedad: C — Notificaciones + Admin.**
> Este módulo es la interfaz web del Panel Admin. No desarrolla la app Android, el ETL ni el backend.

## Documentos y jerarquía

La Constitución General es el documento raíz y prevalece. Este módulo hereda sus principios sin
copiarlos; solo agrega lo específico del frontend web.

| Documento | Ruta real verificada en el repositorio |
|---|---|
| Constitución General v1.0.0 (raíz) | `Analitycs/.specify/memory/constitution.md` |
| Resumen ETL y base analítica | `Analitycs/ResumenAnaliticas.md` |
| Resumen APIAdmin | `APIAdmin/ResumenApi.md` |
| Necesidades de analíticas | `Analitycs/Analyticas del admin.txt` (copia en `APIAdmin/FastApi/`) |
| Backend objetivo del frontend | `APIAdmin/FastApi/service` (`uvicorn app.main:app`) |
| Contrato OpenAPI de reportes | `APIAdmin/FastApi/specs/001-reportes-fastapi/contracts/openapi.yaml` |
| Texto pegado.txt (Constitución General) | No localizado en el repositorio; se usa la ruta de arriba |
| Imagen de la app cliente (referencia visual) | No localizada en el repositorio; ruta por confirmar |

Nota de nomenclatura: versiones anteriores citaban `Resumen(1).md` y dos `Resumen.md`, que no
existen; los nombres reales son los de la tabla.

Clasificación usada en este documento: **[Confirmado]** decisión del usuario o contrato observado;
**[Propuesta]** pendiente de aprobación; **[Pendiente]** contrato o dato sin especificar.

## Core Principles

### I. Frontend Consumidor de la API (NON-NEGOTIABLE)
El flujo analítico es `Firestore → ETL → PostgreSQL → APIAdmin → FrontAdmin`. FrontAdmin **solo**
consume la API HTTP de APIAdmin. **Nunca** accede a Firestore, PostgreSQL ni Redis, ni ejecuta SQL
o ETL. No contiene credenciales de servicio, secretos HMAC ni el secreto del endpoint interno
(`/internal/...`). La URL base de la API es configurable por entorno; `localhost` es solo
configuración de desarrollo. Todos los archivos y el código del front viven en `FrontAdmin/`.
Razón: hereda el Principio I de la raíz (capas que no se saltan).

### II. Separación de Responsabilidades
Se mantienen separados: presentación, estado de cada pantalla, cliente HTTP y adaptación tipada de
respuestas. Autenticación, headers, tratamiento de errores y configuración de URL se centralizan
en un único lugar. Se reutilizan componentes de formularios, tarjetas, filtros y estados visuales,
sin crear abstracciones que no tengan uso real. Razón: permitir que el contrato con la API cambie
tocando una sola capa.

### III. Autenticación Propia de Administradores (decisión confirmada)
**[Confirmado]** El login usa cuentas propias de administradores (`admin_users`) con contraseñas
guardadas como hash bcrypt **en el backend**. El frontend consume ese contrato y **no** introduce
Firebase Authentication para administradores.

Reglas del frontend:
- Envía `username`, `password` y `timezone` a `POST /api/admin/auth/login`, por HTTPS en el entorno
  desplegado. El backend verifica contra el hash y devuelve el token; el hash nunca llega al
  navegador.
- El navegador **no** calcula ni envía un hash como sustituto de la contraseña ni verifica
  credenciales. Al crear o cambiar contraseña, el backend genera y guarda el hash.
- Respuesta esperada: `access_token`, `token_type`, `expires_at`. Las consultas protegidas usan
  `Authorization: Bearer <token>`.
- El token es **opaco**: el front no lo firma ni asume que es JWT. La expiración sale de
  `expires_at`; no se define otro tiempo de sesión.
- `timezone` se envía con un identificador IANA admitido por la API; no se asume que todo alias del
  navegador sea aceptado (la API rechaza, por ejemplo, `America/Buenos_Aires`).
- **401** en consulta protegida: limpiar sesión y volver al login. **401** en el propio login:
  informar credenciales inválidas en el formulario. **403**: informar falta de permiso.
- No se guardan contraseñas en almacenamiento del navegador; no se registran contraseñas ni tokens
  en logs; los campos de contraseña se limpian al completar o abandonar el flujo.
- La política de almacenamiento del token se documenta en `/plan`. No se introducen cookies,
  refresh tokens ni endpoints inexistentes por cuenta propia.
- El **backend es la autoridad de permisos**. Ocultar botones no sustituye la autorización del
  servidor. El rol se obtiene de `GET /api/admin/admins/me`; el nombre exacto del campo se verifica
  contra el contrato, no se inventa.

### IV. Roles y Gestión de Administradores
`Admin`: consulta analíticas y administra su propio perfil, email y contraseña. `SUPERADMIN`:
además realiza las acciones de gestión de otros administradores que habilita la API. Se respetan
las restricciones documentadas: un único SUPERADMIN creado por CLI; no editable ni eliminable por
las rutas de gestión de terceros; el username `me` está reservado; la gestión crea usuarios con
rol `Admin`, nunca `SUPERADMIN`. Eliminar requiere confirmación en la interfaz y toda acción con
cambios informa su resultado. **Fuera de alcance** sin spec y contrato acordados: registro
público, recuperación de contraseña y cualquier funcionalidad no disponible en la API.

### V. Integridad de Analíticas y Contratos
La API es la fuente de valores y agregaciones. El front puede formatear números y preparar series
para presentación, **sin** redefinir denominadores, períodos, criterios de actividad ni unidades de
tiempo. Se distinguen cero, `null`, ausencia de datos, carga y error. Los datos demográficos
ausentes se muestran como "no informado" cuando el contrato lo indique, sin categoría inventada
(coherente con el Principio IV de la raíz). Los filtros de la UI corresponden a parámetros reales
del endpoint: no se simula un filtro regional o temporal no soportado. No se equiparan
competencias, grupos y desafíos sin definición acordada. La capa de adaptación normaliza según
contrato, incluida la edad promedio, que hoy puede llegar como string numérico; si es inválida o
nula **no** se convierte en cero. Mocks y ejemplos son solo de desarrollo/pruebas, identificados
como tales, y nunca sustituyen datos reales en silencio. Antes de implementar se exige OpenAPI o
ejemplos de respuesta, y acuerdo escrito para todo cambio de contrato entre módulos.

### VI. Datos Sincronizados y Comportamiento sin Conexión
El ETL corre cada 12 horas: las analíticas son una **fotografía** de los datos sincronizados, no
tiempo real. Refrescar la pantalla vuelve a consultar la API; **no** dispara el ETL. Iniciar
sesión, hacer consultas nuevas y modificar administradores **requiere conexión con APIAdmin**
(puede ser una red local; no implica internet pública). Se distingue la hora de la última consulta
exitosa del front de la hora de la última sincronización ETL; esta última solo se muestra si la API
la proporciona y nunca se deduce del cron ni del TTL de Redis. Son tres conceptos distintos que no
se confunden: la **frecuencia del ETL** (cada 12 horas, texto fijo), el **TTL de caché** del
servidor (detalle interno, no se muestra en la interfaz) y la **hora de consulta** (fecha y hora
locales de la última respuesta correcta del bloque).

**[Confirmado — decisión del usuario, 2026-10-13, spec 002 Q3]** El panel conserva únicamente en
memoria, durante la sesión abierta, los últimos resultados correctos. Ante un fallo de conexión los
mantiene visibles con aviso de desactualización, su fecha y hora de consulta originales y la opción
de reintentar. Se eliminan al recargar la página, cerrar sesión o cambiar de administrador. Nunca
se muestra el resultado de un filtro anterior como si correspondiera al nuevo. No se persisten en
`localStorage`, `sessionStorage` ni IndexedDB, y no se promete funcionamiento offline tras cerrar o
recargar la página, ni PWA ni persistencia offline en v1.

### VII. Diseño, Usabilidad y Accesibilidad
Interfaz web **adaptable a PC y celular**, en español. Identidad visual tomada de la app cliente
como referencia: fondo crema, superficies claras, texto azul oscuro, acentos celestes/turquesas,
bordes suaves y tarjetas redondeadas; no se copian las pantallas del launcher ni las anotaciones
violetas de la imagen. Colores y espaciados se definen como **tokens reutilizables**; los valores
exactos se verifican con diseño y no se inventan como códigos de marca oficiales. Se prioriza la
lectura de indicadores, gráficos, filtros y tablas. Tablas, gráficos y formularios deben ser
usables en celular. Requisitos mínimos: etiquetas claras, foco visible, navegación por teclado y
estados que no dependan solo del color. Cada sección de analíticas maneja carga, éxito, vacío y
error sin que un fallo aislado inutilice el dashboard, y un cambio de filtro nunca muestra una
respuesta anterior como si correspondiera a la nueva selección. Los mensajes de la interfaz son
comprensibles para personas no técnicas: no nombran módulos ni sistemas internos ni describen
detalles de caché. Las etiquetas de UI son
respetuosas; todo mapeo entre categorías de backend y presentación se documenta sin alterar su
significado.

### VIII. Verificación, Documentación y Flujo Spec-Kit
Se hereda el Principio VI de la raíz. Verificaciones necesarias en los puntos de contacto con la
API: login, expiración, 401/403, permisos por rol, filtros y adaptación de respuestas. Las pruebas
con mocks **no** reemplazan las comprobaciones de integración contra la API real. Se añade revisión
visual en PC y celular y checks de build/tipos/lint cuando el stack los incorpore. No se
incorporan frameworks de testing sin necesidad documentada y validación del área responsable.
Documentación: `README.md` (setup, configuración, ejecución), `/docs` (documentación viva) y
`/specs` (features); se actualizan junto con el cambio. Toda spec declara **área C**, comportamiento
sin conexión y contratos externos. Flujo obligatorio: `constitution → specify → clarify → plan
(Constitution Check) → tasks → implement`.

## Alcance, Stack y Estado de las Decisiones

**Alcance confirmado:** login y cierre de sesión; dashboard de analíticas globales; perfil del
administrador; cambio de email y contraseña propia según la API; gestión de administradores para
el SUPERADMIN.

**Stack [Confirmado]:** React + TypeScript para el frontend web. Kotlin corresponde a la app
Android y no se usa aquí. **[Propuesta inicial]** estilos con CSS; cualquier biblioteca de estilos
se justifica en `/plan`. Herramienta de build, enrutamiento, gráficos y testing se eligen en
`/plan`, justificando cada dependencia.

**Estado del repositorio (2026-10-13):** `FrontAdmin/` tiene Spec Kit instalado, specs, planes y
tareas de 001 y 002, y todavía no tiene la aplicación React + TypeScript. El prototipo HTML/JS
anterior (sesión y URL de API en `localStorage`, Chart.js por CDN) se movió a
`prototypes/legacy/` como referencia, fuera del punto de entrada y del build; no es una decisión
de stack vigente ni se migra (plan de 001, R11). El front temporal
`APIAdmin/FastApi/service/app/static/test_front.html` es solo de pruebas y no es referencia de
arquitectura.

| Decisión | Estado |
|---|---|
| React + TypeScript | Confirmado |
| Autenticación propia con hash bcrypt en backend | Confirmado |
| Roles Admin / SUPERADMIN según API | Confirmado (contrato observado) |
| CSS como base de estilos | Propuesta inicial |
| Degradación ante pérdida de conexión (resultados solo en memoria) | Confirmado (2026-10-13, spec 002 Q3) |
| Build, router, gráficos, testing | Pendiente de `/plan` |

## Contratos Pendientes con APIAdmin

A enumerar y cerrar por escrito antes de `/specify`/implementación: campos completos de las
respuestas de cada endpoint y su OpenAPI actualizado (incluidos `/admins/me` y `/admins`); campo
exacto del rol; unidades (tiempo de pantalla); valores admitidos de `status`; formato de
`period_key`; tipo numérico de la edad promedio; categorías demográficas y su representación de
"no informado"; metadatos de última sincronización ETL (hoy no existen en la API); política de
CORS por entorno; formato de errores 401/403/422; zonas horarias IANA admitidas.

Correcciones de APIAdmin **propuestas y sin aplicar** que condicionan analíticas (detalle en
`docs/contrato-apiadmin.md` §13): **P2** (promedio de tiempo de pantalla por rango de edad con igual
peso por usuario, que mantiene bloqueada la métrica M3) y **P7** (zona horaria en la caché de
registros por período, que bloquea M5 mientras pueda devolver resultados de otra zona). Mientras no
estén aplicadas y registradas, el frontend no habilita esas métricas ni afirma que el backend ya fue
corregido. El evento de la app que genera el registro de actividad sigue sin confirmarse con el
área Android.

## Alineación Documental con la Constitución General

La Constitución General v1.0.0 (Principio V) indica que las contraseñas son responsabilidad
exclusiva de Firebase Authentication y (Principio VII) lista Firebase como proveedor de Auth.
**Nota de alineación:** esa regla describe a los **usuarios de la app Android**. Para los
**administradores de plataforma** del Panel Admin rige la decisión confirmada por el usuario de
autenticación propia con hash en el backend. Esta nota **no** modifica la Constitución General ni
afirma que el equipo completo haya ratificado una enmienda; la precisión del alcance en la raíz
queda como tarea de alineación documental, que seguiría el proceso de enmienda de la raíz. Esta
discrepancia documental no reabre la elección de autenticación.

## Governance

Esta Constitución de módulo no puede contradecir las decisiones cerradas del Principio VII de la
raíz. Todo plan verifica cumplimiento mediante el "Constitution Check" de `/speckit-plan`.

**Versionado (compatible con la raíz):** MAJOR: redefinición o eliminación de principios o
decisiones cerradas; MINOR: nueva sección o regla; PATCH: aclaraciones. Mientras sea borrador se
usa `0.x`; la `1.0.0` solo se asigna tras ratificación real.

**Enmiendas:** propuesta por escrito (spec o issue) → aprobación explícita de al menos 2
integrantes → actualizar este documento y versión → registrar en commit
`constitution(vX.Y.Z): [descripción]`. Si el cambio roza una decisión cerrada de la raíz, primero
se enmienda la raíz.

**Historial de versiones:**
- 0.1.0 — Borrador inicial de FrontAdmin basado en Constitución General v1.0.0; sin ratificación.
- 0.2.0 — Confirma la política de resultados en memoria (Principio VI), distingue TTL de caché,
  frecuencia del ETL y hora de consulta, agrega mensajes comprensibles (Principio VII) y registra P2
  y P7 como pendientes sin aplicar; sin ratificación.
- 0.2.1 — Aclaraciones: nombres reales de los resúmenes, backend objetivo FastApi y estado del
  repositorio (Spec Kit instalado, prototipo en `prototypes/legacy/`). Propuesta del solicitante
  del módulo el 2026-10-13; aprobación de 2 integrantes y commit `constitution(v0.2.1)`
  pendientes; sin ratificación.

**Version**: 0.2.1 (borrador) | **Ratified**: TODO(RATIFICATION_DATE): sin ratificación del equipo | **Last Amended**: 2026-10-13
