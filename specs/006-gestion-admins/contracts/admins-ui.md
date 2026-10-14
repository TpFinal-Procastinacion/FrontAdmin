# Contrato de UI: pantalla de administradores

**Feature**: `006-gestion-admins`. Referencias a 001 (tokens, layout, guard) y 005 (`TextField`, `PasswordField`, textos de contraseña). Los textos son **propuestas de redacción** salvo los heredados de la spec; se confirman en la revisión de textos. Todo en español; sin nombrar sistemas internos (APIAdmin, bcrypt, token, endpoint, Postgres) ni reproducir mensajes del servidor.

## Ruta y navegación

- `/administradores` es la ruta de 001: `RequireSession` + `RequireRole([SUPERADMIN])`; un `Admin` va a `/acceso-denegado` ("No tenés permiso para esta sección") **sin** consultar nada. 006 reemplaza el contenido "Próximamente" y **activa** la entrada de menú "Administradores" solo para `SUPERADMIN` (DG-3); no define otro guard ni subrutas (research R1).
- La estructura interna es estado en memoria: no hay `username` en la URL.

## Estructura de la página

```text
AdminsPage (key = generation:adminId)
├── encabezado "Administradores"  · "Nueva cuenta" · "Actualizar"
├── región de estado (role="status" / role="alert")
├── lista de cuentas (AccountList → AccountCard[])
│   · carga · error + "Reintentar" · sin permiso · aviso "No se pudo actualizar la lista"
└── panel (uno a la vez)
    ├── CreateAccountForm
    └── AccountPanel (cuenta manageable)
        ├── datos de la cuenta (usuario, email, rol, estado)
        ├── EditAccountForm (email, estado) + aviso de desactivación
        ├── acción "Restablecer contraseña…"  → ResetPasswordDialog
        └── acción "Eliminar…"                → DeleteAccountDialog
```

Pantallas angostas (320 px): lista y panel apilados, una columna, sin desplazamiento horizontal de la página; ≥ ~960 px: lista y panel lado a lado. La lista no es una tabla ancha: cada cuenta es una tarjeta con Usuario, Email (o "Sin email"), Rol y Estado ("Activa"/"Inactiva", con texto, no solo color).

## Cuentas por tipo de acceso

| Tipo | Presentación | Acciones |
|---|---|---|
| `manageable` | tarjeta + botón "Gestionar {usuario}" (nombre accesible con el usuario) | detalle, editar, restablecer, eliminar |
| `protected` (SUPERADMIN) | tarjeta con etiqueta "Cuenta protegida" | ninguna |
| `unmanageable` | tarjeta con los datos como texto y "Esta cuenta no se puede gestionar desde el panel" | ninguna; no se construye ninguna ruta con su usuario |

## Formularios

**Crear** (`CreateAccountForm`): "Usuario", "Email (opcional)", "Contraseña", "Confirmar contraseña", rol "Admin" como texto fijo (sin control). Botón "Crear cuenta" ("Creando cuenta…" en curso). Errores asociados al campo (`aria-describedby`, `aria-invalid`); foco al primer campo con error. Reglas y mensajes de validación local:

| Campo | Condición | Mensaje |
|---|---|---|
| Usuario | longitud ≠ 3..100 | "El usuario debe tener entre 3 y 100 caracteres" |
| Usuario | contiene `/ ? #` o `%` | "El usuario no puede contener / ? # ni %" |
| Usuario | `me` (recortado, sin distinguir mayúsculas) | "Ese nombre de usuario está reservado" |
| Email | no vacío y inválido | "Ingresá un email válido" (política de 005; más de 255: mensaje de longitud) |
| Contraseña | fuera de 8..128 caracteres | "La contraseña debe tener entre 8 y 128 caracteres" |
| Confirmar | distinta | "Las contraseñas no coinciden" |

**Editar** (`EditAccountForm`): "Email" y "Estado" (activa/inactiva, control accesible con etiqueta visible); "Guardar cambios" deshabilitado sin cambios ("Sin cambios") y habilitado con "Hay cambios sin guardar". Email vacío con email guardado → "El email no puede quedar vacío". Al pasar a Inactiva aparece, antes del botón: "Esta persona no va a poder iniciar sesión de nuevo. Las sesiones que ya tenga abiertas pueden seguir activas hasta que venzan."

**Restablecer** (`ResetPasswordDialog`, modal): título "Restablecer contraseña de «{usuario}»", "Contraseña nueva", "Confirmar contraseña nueva", advertencia "La persona afectada mantiene sus sesiones abiertas hasta que venza su token. Cambiar la contraseña no las cierra.", botones "Restablecer contraseña" y "Cancelar". Foco inicial en "Contraseña nueva". Nunca muestra la contraseña tras el éxito.

**Eliminar** (`DeleteAccountDialog`, `role="alertdialog"`): "Vas a eliminar a «{usuario}». Esta acción es definitiva.", la advertencia de sesiones abiertas, botones "Eliminar" y "Cancelar"; **foco inicial en "Cancelar"** (DP-2, por defecto). Escape y "Cancelar" descartan sin enviar.

## Mensajes de estado

| Situación | Texto (propuesta) | Región |
|---|---|---|
| Éxito crear / editar / restablecer / eliminar | "Administrador creado" / "Cambios guardados" / "Contraseña restablecida" / "Administrador eliminado" | `role="status"` |
| 409 en creación | "El usuario o el email pueden estar en uso" + "Comprobar usuario" | `role="alert"` |
| Resultado de "Comprobar usuario" | "Ese usuario ya existe" / "No existe una cuenta con ese usuario. Revisá también el email." | `role="status"` |
| Incierto (crear/editar/eliminar) | "No pudimos confirmar el resultado. Puede que la operación se haya aplicado o no." + "Comprobar" + "Cerrar" | `role="alert"` |
| Incierto (restablecer) | "No pudimos confirmar si se cambió la contraseña. Puede que sí o puede que no. Podés volver a enviar el cambio o consultar con la persona afectada." | `role="alert"` |
| Resultado de "Comprobar" | "Los cambios figuran aplicados" / "…no figuran aplicados en este momento" / "Existe una cuenta con ese usuario" / "No figura creada en este momento" / "La cuenta figura eliminada" / "La cuenta todavía figura"; siempre con "Es el estado en este momento: una solicitud perdida podría procesarse después" | `role="status"` |
| Falla de red / servidor (lectura) | textos distintos: "Sin conexión con el servidor" / "No pudimos cargar los datos. Probá de nuevo" + "Reintentar" | `role="alert"` |
| 404 | "Esa cuenta ya no existe" | `role="status"` |
| Cuenta protegida / no gestionable | "Esta cuenta está protegida y no se puede modificar" / "Esta cuenta no se puede gestionar desde el panel" | texto |
| Sin permiso | "No tenés permiso para esta acción" / "…para ver esta sección" | `role="alert"` |

Ningún texto afirma que desactivar, eliminar o restablecer revoca el token o corta el acceso a las analíticas; ninguno dice "no se aplicó" ante un resultado incierto.

## Accesibilidad y foco

Etiquetas visibles; mostrar/ocultar contraseña con botón de estado anunciado (`PasswordField`, DG-4); diálogos con foco atrapado, Escape y retorno del foco al control que los abrió; al abrir un panel el foco va a su encabezado; tras crear → "Nueva cuenta"; tras eliminar → encabezado de la lista; tras error de validación → primer campo con error; botones de fila con nombre que incluye el usuario ("Gestionar maria.perez"); ningún estado depende solo del color; tabulación en orden visual; contraste y foco con los tokens de 001 (crema, azul oscuro, celeste); usable desde 320 px y por teclado.
