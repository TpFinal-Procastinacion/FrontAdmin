# Contrato de interfaz: pantalla "Mi perfil"

**Feature**: `005-perfil-admin`. Presentación dentro del layout de 001. Textos en español, sin detalles internos ni mensajes del servidor (spec FR-034).

## Ruta y acceso

`/perfil` (**DP-1 confirmada**, alineada con la navegación de 001; pendiente de aplicar en los documentos de 001): `RequireSession` y ambos roles (`Admin`, `SUPERADMIN`); entrada de menú "Mi perfil" activa. Sin sesión → login con retorno (001 FR-021); con identidad distinta o logout → la pantalla se desmonta.

## Composición

`h1` "Mi perfil" con tres zonas:

| Zona | Contenido | Editable |
|---|---|---|
| Datos de la cuenta | Usuario y Rol (rótulo de 001) como solo lectura, con el texto "No se puede modificar desde aquí" | No |
| Email | `TextField` "Email" con valor guardado o vacío + "Sin email registrado"; "Guardar email"; indicador "Hay cambios sin guardar"; "Verificar" solo en estado incierto | Sí (único campo editable) |
| Contraseña | Formulario separado: "Contraseña actual", "Contraseña nueva", "Confirmar contraseña nueva" (ocultas, con mostrar/ocultar); "Cambiar contraseña" | Sí |

Cada formulario es un `form` con `fieldset`/`legend` y su propio estado. Solo se muestran `username`, `email` y `rol`: nunca `admin_id`, `created_by`, `created_at`, `is_active`, hashes, tokens ni otros datos internos.

## Estados

| Estado | Contenido |
|---|---|
| Carga inicial | indicador con nombre accesible; sin formularios |
| Perfil | datos + formularios |
| Error de carga inicial | mensaje (conexión o servidor) + "Reintentar"; sin formularios ni datos inventados |
| Error de refresco | aviso no bloqueante; el perfil confirmado sigue visible; no cambia el estado de ninguna operación |
| Enviando | botón ocupado ("Guardando…" / "Cambiando contraseña…"), envío bloqueado (clic y Enter) |
| Éxito (email) | "Email actualizado" |
| Éxito (contraseña) | **sin mensaje en esta pantalla**: cierre local y login con "Cambiaste tu contraseña. Ingresá nuevamente" (no revoca el token ni cierra otras pestañas; el aviso no lo promete) |
| Error de campo | mensaje asociado al campo (`aria-describedby`, `aria-invalid`); el borrador se conserva |
| Resultado no confirmado | mensaje de "no pudimos confirmar" distinto para conexión y para servidor, sin éxito ni cierre de sesión ni reintento automático; email: "Verificar" (reconsulta `/me`, sin repetir el `PATCH` ni tocar el borrador); contraseña: explica la situación y las opciones, sin "Verificar" ni verificación automática |

## Mensajes (fijos; fuente única `copy.ts`)

- Email: vacío "Ingresá tu email"; formato "Ingresá un email válido"; 409 "Ese email ya está en uso"; longitud "El email no puede superar los 255 caracteres"; 400 "Tu cuenta no se puede modificar desde el panel"; otros 4xx "No se pudo guardar el email".
- Contraseña: ver `../data-model.md` §7. Incierto (redacción propuesta): "No pudimos confirmar si tu contraseña se cambió. Puede que sí se haya aplicado. Podés intentarlo de nuevo (si la contraseña actual figura como incorrecta, probá con la nueva) o cerrar sesión e ingresar con tu contraseña nueva; si no funciona, ingresá con la anterior."
- Aviso del login tras el cierre local: "Cambiaste tu contraseña. Ingresá nuevamente".
- Ningún texto menciona APIAdmin, bcrypt, token (como revocación), endpoint ni reproduce `detail`.

## Comportamiento de los formularios

- Validación local al enviar (y al salir del campo para el formato y la longitud); foco al primer campo con error tras un rechazo local. El email se recorta solo en los extremos antes de validar y enviar.
- Las contraseñas están ocultas por defecto; cada control mostrar/ocultar es un botón con `aria-pressed` y estado anunciado; al éxito se vacían y vuelven a ocultarse antes del cierre local.
- El borrador de email sucio no se pisa con un refresco ni con "Verificar"; un éxito deja el valor confirmado.
- Abandonar la pantalla, cerrar sesión, vencer la sesión o cambiar de administrador vacía contraseñas y descarta borradores. **No hay advertencia al abandonar con cambios sin guardar (A-3: fuera del alcance).**

## Accesibilidad y diseño

- Etiquetas visibles, foco visible, orden de tabulación = orden visual, Enter envía una sola vez; regiones `role="status"` (carga, envío, éxito, incierto) y `role="alert"` (errores), sin mover el foco innecesariamente; significado no dependiente solo del color.
- Tokens de 001 (crema, azul oscuro, celeste); una columna desde 320 px sin desplazamiento horizontal; en PC los formularios pueden disponerse en dos columnas sin cambiar el orden de lectura.
