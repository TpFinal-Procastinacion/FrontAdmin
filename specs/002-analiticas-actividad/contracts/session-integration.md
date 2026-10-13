# Contrato interno: integración de 002 con sesión y cliente de 001

**Fecha**: 2026-10-13. **Área**: C — Notificaciones + Admin.
Contrato de diseño entre features; las interfaces aún no están implementadas.
Fuentes: 001 [data-model.md](../../001-acceso-panel/data-model.md),
[research.md](../../001-acceso-panel/research.md),
[apiadmin-auth.md](../../001-acceso-panel/contracts/apiadmin-auth.md) y
[ui-routes.md](../../001-acceso-panel/contracts/ui-routes.md); 002 FR-001–005,
FR-008, FR-040–042 y [research.md](../research.md) R4/R5.

## 1. Responsabilidades

001 mantiene login, restauración por `/api/admin/admins/me`, credencial opaca, rol,
vencimiento y cierre de sesión. Su cliente HTTP es el único que adjunta Bearer y trata 401.
002 no introduce login, token store, refresh, logout remoto ni otro fetch protegido.

La ruta `/` usa `RequireSession` y `RequireRole([SUPERADMIN, Admin])` de 001 dentro de su
layout. 002 reemplaza HomePage por DashboardPage sin cambiar la ruta. Solo el estado
`authenticated` admite un coordinador de analíticas y consultas. Verificación de perfil,
error recuperable, sesión anónima o rechazada no muestran ni consultan las analíticas.

## 2. Snapshot público de sesión

Tipos declarativos que 001 debe exponer al consumidor 002:

```ts
type AuthenticatedSessionSnapshot = {
  status: "authenticated";
  generation: number;
  adminId: number;
  timezone: string; // IANA guardada en el login, normalizada según 001
  expiresAt: number; // epoch ms
  rol: "SUPERADMIN" | "Admin";
  sessionAbortSignal: AbortSignal;
};

type SessionSnapshot =
  | AuthenticatedSessionSnapshot
  | { status: "anonymous" | "authenticating" | "verifyingProfile"
      | "recoverableError" | "rejected"; generation: number };
```

Este snapshot no contiene `accessToken`, contraseña ni el perfil completo. La identidad
proviene de `AdminResponse.admin_id`, no de interpretar el token. `timezone` es la usada
en el login; no se recalcula con `Intl` para cada consulta ni se cambia silenciosamente a UTC.

La identidad del runtime de analíticas es `{generation, adminId, timezone}`. Su generación
cambia al iniciar un login nuevo, cerrar sesión o expirar, conforme al diseño de 001.
Un nuevo login de la misma cuenta también es una sesión nueva para los resultados en memoria.
El signal representa la vida real de esa generación; desuscribir una vista no lo aborta.

## 3. Cliente protegido compartido

```ts
type ProtectedRequestOptions = {
  query?: Readonly<Record<string, string | number>>;
  signal: AbortSignal; // controlador de solicitud del coordinador 002
  expectedGeneration: number;
};

declare function requestProtected(
  path: string,
  options: ProtectedRequestOptions
): Promise<unknown>;
```

Esta operación GET de diseño pertenece al cliente de 001 en `src/api/client.ts`; no es
otro cliente ni un archivo de implementación nuevo. La query contiene únicamente filtros
validados. En M2 total se omite `period_key`, en vez de enviar vacío, null o undefined.

El cliente obtiene credencial/URL/vencimiento de 001, adjunta
`Authorization: Bearer <token>` y `X-Client-Timezone` con la zona del snapshot vigente en toda
consulta protegida (los endpoints que no lo leen lo ignoran; M5 lo usa cuando se habilite),
según 001 data-model §6. 002 no fabrica
el header Bearer ni lee el almacenamiento de sesión.

La solicitud se cancela si aborta el signal local **o** el signal de esa generación. La
composición de señales queda encapsulada en el cliente; 002 no necesita una biblioteca ni
decide cómo 001 administra su AbortController. Antes de iniciar se verifica autenticación,
`expectedGeneration` y `expiresAt`; se compara nuevamente al resolver éxito o error.

Orden obligatorio para el resultado:

1. Si la generación ya no coincide o la solicitud fue abortada, descartar como `aborted`.
2. Solo para la generación vigente, tratar un 401 mediante el único manejador de 001.
3. Normalizar los demás errores y devolver el cuerpo exitoso como `unknown`.
4. El adaptador 002 valida forma, tipos y coincidencia de filtros antes de admitir un éxito.
5. El coordinador/reducer vuelve a comprobar scope, queryKey y requestId antes de guardar.

También los errores se someten a estas comprobaciones. Un 401 tardío de una sesión anterior
no cierra la sesión nueva; un éxito posterior a logout no restaura resultados. La protección
de generación por sí sola no resuelve carreras entre filtros dentro de la misma sesión:
para eso 002 agrega queryKey y requestId.

## 4. Semántica de errores para 002

Se reutiliza `ApiError.kind` de 001 y su normalización de `detail` string/lista. No se
muestran cuerpos crudos, nombres de módulos, endpoints ni mensajes técnicos del servidor.

| kind/origen | Comportamiento |
|---|---|
| `unauthorized` / 401 vigente | 001 cierra una sola vez, aborta la generación y vuelve al login; 002 borra todos sus resultados |
| Vencimiento de `expiresAt` | Igual al cierre por 401; sin cálculo alternativo de duración |
| `forbidden` / 403 | Error de permiso en el bloque, sesión intacta |
| `network` | Con último éxito misma clave, mostrarlo desactualizado con su hora original y Reintentar; sin ese éxito, error |
| `server` / 5xx | Error del bloque y Reintentar; otros bloques siguen funcionando |
| `validation` / 422 | Mensaje comprensible del bloque; no convertir a cero ni crear otro filtro |
| `invalidResponse` | Error de interpretación del bloque, nunca cero/vacío inventado |
| `notFound` | Error del bloque; no tratarlo como disponibilidad automática de M3/M5 |
| `aborted` / generación o requestId obsoleto | Ignorar sin error visible, datos ni nueva hora de consulta |

El cierre concurrente por varios 401 es idempotente y pertenece a 001. Ningún 403 ni fallo
de conexión cierra la sesión. 002 no solicita nuevamente `/me` por cada métrica.

## 5. Runtime de consultas y deduplicación

`AnalyticsProvider` está dentro del árbol privado y comparte un coordinador por scope con
todas las tarjetas y futuras secciones 003/004. El estado visual usa Context + reducer;
el coordinador mantiene referencias a consultas en vuelo separadas del reducer.

`ensureLoaded(metricId)` reutiliza estado o solicitud vigente y solo arranca la carga
inicial pendiente. `ensureQuery` registra la Promise antes de exponerla a otra llamada;
solicitudes de la misma métrica/clave ya en vuelo comparten Promise. `Actualizar`,
`Reintentar` y una selección válida nueva consultan aunque exista resultado guardado,
pero tampoco duplican la misma solicitud vigente.
La unión solo admite una entrada de scope/requestId vigentes y signal no abortado. Invalidar
un request lo marca obsoleto sincrónicamente; una Promise cancelada para la misma clave no
se reutiliza al restaurar un filtro válido.

Un efecto de tarjeta solo se suscribe, solicita `ensureLoaded` y se desuscribe al limpiar.
No aborta el request compartido ni vacía resultados. Por eso el ciclo de efectos repetido
de StrictMode conserva el registry y no envía otra consulta idéntica. No se omite cleanup
ni se suprime la repetición con una bandera de ejecución de componente.

M2/M5 validan y calculan la clave canónica antes de decidir un aborto. Si el borrador previo
era válido y la clave aplicada sigue vigente, editar su representación conserva requestId,
solicitud y resultado, sin otro request: dos días de la misma semana ISO son un ejemplo.
Una clave distinta o un borrador inválido sí invalida/aborta y aumenta requestId. Recuperar
un borrador válido después de invalidar inicia una solicitud nueva incluso si coincide con
la última clave aplicada; una solicitud cancelada no se considera vigente ni deja al bloque
cargando sin request. Fin de sesión o scope distinto cancela todas las consultas. No hay
polling, reintentos automáticos ni actualización por foco.

M2 aplica al completar una selección válida; M5 aplica un período válido cuando se habilite.
M3 futuro aplica los atajos inmediatamente y el rango personalizado con `Consultar`.
Editar los campos M3 a un rango distinto del aplicado, inválido o incompleto cancela la
solicitud anterior y deja el borrador pendiente; una representación equivalente de un rango
válido vigente no lo cancela. Después de una cancelación, completar de nuevo el rango anterior
requiere aplicarlo y no revive su request viejo. Un borrador válido pendiente usa `pendingFilter`
con `activeRequest=null`, resultado anterior rotulado o ningún resultado; abandona el estado
de carga del request cancelado. Un borrador inválido usa `invalidFilter`, un estado distinto.
`Actualizar`/`Reintentar` con rango M3 válido
pendiente lo aplican como `Consultar` para usar los filtros actuales. Si es inválido, omiten
ese bloque y conservan su error, sin consultar el rango anterior como si fuera vigente.

Una selección aplicada distinta o recuperada tras invalidación consulta aunque ya exista
un éxito para esa clave; `ensureLoaded` solo deduplica montaje/resuscripción y no bloquea
esa acción. `Actualizar` omite todos los borradores inválidos. El éxito anterior permitido
por US2.5, o conservado mientras un rango espera aplicación, se rotula como anterior y es
distinto de `stale` del filtro actual.

El `finally`/cleanup de una consulta solo elimina `inFlight` si la entrada aún tiene su
requestId. En A → B → A, finalizar la primera A no borra el registro de la segunda A.

Verificación prevista, con reloj en 17/10/2026: elegir 13/10/2026 y 14/10/2026 para M2 semana debe conservar un único
request de `2026-42`; editar válido → inválido → mismo período válido debe cancelar el primero
y crear una solicitud nueva al recuperar la selección, sin un estado de carga sin request.
Para M3 futuro, `Actualizar`/`Reintentar` deben consultar un borrador válido pendiente y omitir
uno inválido. Son expectativas declarativas, sin pruebas funcionales ejecutadas en esta fase.

## 6. Limpieza y conservación

Al dejar de estar autenticado o cambiar el scope, se invalida el runtime anterior y se
limpian en memoria: selecciones, estados, errores, último éxito por clave y registry en
vuelo. Esto se coordina con la señal/cambio de generación de 001, antes de admitir el nuevo
scope en pantalla. El nuevo administrador empieza con un runtime vacío, aunque sea la
misma cuenta. Los guards de 001 impiden cualquier frame con resultados del scope anterior.

El cleanup de una tarjeta o una resuscripción de vista nunca representa por sí solo ese
evento de limpieza. El dueño del fin real de sesión es SessionProvider/cliente de 001.
Recargar la página crea un runtime de analíticas vacío; solo la credencial de 001 puede
restaurarse desde sessionStorage. Analíticas, Promises y filtros de 002 no se serializan
en ese storage ni en localStorage, IndexedDB o URL.

Un éxito vigente, incluidos null y serie vacía, se guarda por su clave con `consultedAt`
epoch ms al recibir/validar la respuesta. Solo una nueva respuesta correcta lo reemplaza.
Releer memoria, abortar, fallar o recibir una respuesta vieja no cambia la hora. La vista
la formatea en español y hora local del navegador, sin confundirla con la sincronización
de datos ni con un TTL del servidor.
El formatter ensambla `DD/MM/AAAA HH:MM` con los componentes de `Intl.formatToParts` y hora
de 24 horas; el formato exacto no depende de los separadores regionales predeterminados.

## 7. Disponibilidad y límites de este contrato

M1/M2/M4 están previstas como habilitadas. M3/P2 y M5/P7 mantienen `enabled=false` y
revisión de habilitación null. No se consultan ni al montar, filtrar, reintentar o actualizar;
sus controles no son operables. No se hace una petición para detectar si el backend fue
corregido. La eventual habilitación requiere una revisión cerrada documentada y evidencia
real; C-M5 se aclara antes de habilitar M5. Este contrato no cambia los cálculos del backend.

La entrega de estas interfaces y de los guards/layout/cliente por 001 es dependencia de
implementación y de pruebas de integración de 002. No exige terminar 001 para redactar
plan/tasks de la entrega parcial. El CORS de APIAdmin/FastApi sigue pendiente de comprobar
en el target (P1, research R2); este documento no certifica conectividad entre orígenes.
