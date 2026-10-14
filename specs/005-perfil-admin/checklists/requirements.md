# Specification Quality Checklist: Perfil del Administrador

**Purpose**: Validar completitud y calidad de la spec antes de `/speckit-clarify` y `/speckit-plan`
**Created**: 2026-10-14
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación en los requisitos (no se eligen bibliotecas, router, estado ni pruebas; los endpoints y campos aparecen como referencias de contrato, igual que en 002 a 004)
- [x] Enfocada en valor para el administrador y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Sin marcadores `[NEEDS CLARIFICATION]`: Q-1 (cierre local tras cambiar la contraseña) y Q-2 (email obligatorio, recortado y con formato básico) se cerraron en clarify el 2026-10-14; no quedan decisiones de producto abiertas (condicional: límite de bytes de bcrypt, PE-4)
- [x] Sin placeholders, requisitos de ejemplo ni comentarios de la plantilla de Spec Kit
- [x] Requisitos testeables y sin ambigüedad
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 5 historias: perfil correcto, ausente y fallos de consulta; campos no editables; email válido, vacío, con espacios, de formato inválido, demasiado largo y rechazo del servidor (409, 422, 400); confirmación distinta; contraseña actual incorrecta y nueva rechazada; envíos duplicados; éxito del email y cierre local tras cambiar la contraseña; resultado incierto con "Verificar" solo para el email; expiración, logout y respuestas tardías; limpieza de contraseñas; PC, celular y teclado
- [x] Casos límite identificados (email igual/vacío/con espacios/`null`/sin formato guardado, 403 no documentado en `PATCH /me`, cuenta eliminada o inactiva, otra pestaña que conserva su token, cambio por un SUPERADMIN, contraseñas multibyte o largas en bytes, doble envío, resultado incierto con efecto aplicado, éxito de contraseña con la pantalla abandonada)
- [x] Alcance acotado con exclusiones explícitas (006 gestión de otras cuentas, rol, `username`, eliminación propia, registro, recuperación, revocación de sesiones, analíticas) y requisitos pospuestos RP-01 a RP-05 (incluidos quitar el email, advertencia al abandonar y "Cuenta creada")
- [x] Dependencias y supuestos identificados (001 sin asumir implementación, DEP-1 a DEP-6, P1 con `PATCH`, P6/D5, PE-1 a PE-4)

## Contrato y trazabilidad

- [x] Cada endpoint documenta campos exactos, validaciones, respuesta exitosa y errores (`GET /me`, `PATCH /me`, `PATCH /me/password`); no se inventaron reglas de contraseña, formatos de email ni códigos HTTP
- [x] Verificado por lectura contra `admin_router.py`, `admin_repository.py`, `core/security.py`, `auth_service.py`, `main.py`, `requirements.txt`, `openapi-apiadmin.json` y `tablaGeneralAdmin.sql` (`admin_users`); no se ejecutó la API
- [x] Excepción del 403 de contraseña documentada (error de campo, sin cierre de sesión ni "falta de permiso") e integración con el manejo central de 001 (DEP-3)
- [x] Efecto sobre el token tras cambiar la contraseña verificado en el código (token sin estado, sin revocación) y resuelto por decisión del usuario (Q-1 = B): cierre local de la pestaña con el aviso acordado; no se asume ni se presenta como revocación, renovación ni cierre de otras pestañas
- [x] Diferencias registradas: ruta de "Mi perfil" no definida en 001 (confirmada `/perfil`); perfil compartido sin operación de actualización y cliente solo `GET`; cierre local con aviso inexistente en 001; la API no valida el formato de email, acepta `null` y `""` y el panel es más estricto (compatibilidad verificada); el 422 de contraseña devuelve `input` (PE-1 bloquea producción); cuenta eliminada o inactiva con token vigente; límite de 72 **bytes** de bcrypt
- [x] Secretos: contraseñas solo en memoria, sin almacenamiento, URL, consola ni logs; sin recortar ni truncar; `input` y `msg` crudos del servidor descartados (ocultarlo no corrige el backend); el panel nunca calcula, recibe ni persiste hashes

## Feature Readiness

- [x] Dependencias de 001 registradas sin redefinir sesión, identidad, rutas, layout ni cliente; cambios mínimos DEP-1 a DEP-6 con propietario (sus documentos no se modificaron)
- [x] Admin y SUPERADMIN cubiertos por igual; sin acciones sobre otras cuentas, rol, `username` ni eliminación
- [x] Formularios independientes, sin reintento automático, con resultado incierto tratado sin afirmar que el cambio no ocurrió
- [x] Constitution Principios I, II, III, IV, VII y VIII reflejados (v0.2.1)
- [x] `tasks.md` de 005 no generado; sin código implementado; APIAdmin, ETL y artefactos de otros features sin modificar (001 y 004 intactos)

## Notes

- **Contratos confirmados (por lectura)**: `GET /me`, `PATCH /me` (200 con perfil completo) y `PATCH /me/password` (200 `{"updated": username}`; 403 = contraseña actual incorrecta).
- **Decisiones del usuario (2026-10-14, clarify)** registradas como confirmación del usuario, sin atribuir aprobación al equipo completo: Q-1 = B (cierre local con "Cambiaste tu contraseña. Ingresá nuevamente"; no es revocación), Q-2 (email obligatorio, recortado y con formato básico; no se puede quitar), DP-1 a DP-4 (`/perfil`, consulta al abrir, "Verificar" solo para el email, campos `username`/`email`/`rol`), A-3 (sin advertencia al abandonar), condiciones de dependencias externas y de pruebas reales.
- **Diferencias con las propuestas originales**: DP-3 explicita que "Verificar" no repite el `PATCH` ni sobrescribe el borrador y no existe para la contraseña; DP-4 retira "Cuenta creada"; Q-1 y Q-2 reemplazan los valores por defecto provisionales.
- **Decisiones abiertas**: ninguna de producto. Condicional: si la verificación real del límite de 72 bytes de bcrypt confirma un truncamiento silencioso, se llevará a clarify si el panel avisa o limita la nueva contraseña en bytes.
- **Cambios necesarios en 001** (no aplicados): ruta `/perfil`, perfil compartido actualizable, cliente con `PATCH` y `forbidden: "caller"`, normalización que descarte `input`, `PasswordField` reutilizable, cierre local con aviso `passwordChanged` y lint `no-console`.
- **Pendientes externos** (no resueltos ni implementados): PE-1 (422 con contraseña en claro; **bloquea producción**), PE-2 (sin revocación de token), PE-3 (cuenta inactiva), PE-4 (72 bytes de bcrypt, por verificar), P1 (también `PATCH`) y P6/D5.
- **Cambios necesarios en 001** (no aplicados): ruta de "Mi perfil", perfil compartido actualizable, cliente con `PATCH`, normalización que descarte `input`, campo de contraseña reutilizable.
- **Pendientes externos** (no resueltos ni implementados): PE-1 (422 con contraseña en claro), PE-2 (sin revocación de token), PE-3 (cuenta inactiva), PE-4 (72 bytes de bcrypt), P1 y P6/D5.
- **Verificación de procedimiento**: los scripts de Spec Kit son solo de Bash y no corren en este equipo (WSL sin distribución); el directorio, la spec y `.specify/feature.json` se actualizaron a mano siguiendo `speckit-specify`. No existe `.specify/extensions.yml`, por lo que no hay hooks que ejecutar. `docs/features.md` conserva "005-…" como carpeta por crear; no se modificó.
- **Evidencia pendiente**: la lectura de código no sustituye una prueba real contra APIAdmin (en particular los códigos de error de ambos `PATCH` y el preflight CORS de `PATCH`), que requiere P1.
