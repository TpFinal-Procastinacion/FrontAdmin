# Specification Quality Checklist: Gestión de Administradores

**Purpose**: Validar completitud y calidad de la spec tras `/speckit-clarify` (2026-10-14) y antes de `/speckit-plan`
**Created**: 2026-10-14
**Feature**: [spec.md](../spec.md)

## Content Quality

- [x] Sin detalles de implementación en los requisitos (no se eligen bibliotecas, router, estado ni pruebas; los endpoints y campos aparecen como referencias de contrato, igual que en 002 a 005)
- [x] Enfocada en valor para el SUPERADMIN y en el comportamiento observable
- [x] Escrita para el equipo de producto y área C
- [x] Secciones obligatorias completas

## Requirement Completeness

- [x] Sin marcadores `[NEEDS CLARIFICATION]`: Q-1 y DP-3 (acotada) quedaron resueltas en clarify; no se reabren decisiones confirmadas de 001 y 005; las DP sin aprobar tienen valor por defecto conservador y no bloquean el plan
- [x] Sin placeholders, requisitos de ejemplo ni comentarios de la plantilla de Spec Kit
- [x] Requisitos testeables y sin ambigüedad
- [x] Criterios de éxito medibles y sin tecnología
- [x] Escenarios de aceptación definidos para las 8 historias (US8 = restablecimiento de contraseña, GA6): permisos (SUPERADMIN, Admin por URL, 403 del servidor), lista y detalle, creación válida e inválida, username duplicado, reservado (`me`) y con `/ ? # %`, 409 con "Comprobar usuario" (un 404 no implica email libre), email duplicado, protección del SUPERADMIN, edición solo con campos modificados (`is_active:false` enviado), activar/desactivar con aviso de sesiones, confirmación y cancelación de eliminación definitiva, restablecimiento de contraseña con confirmación local y advertencia de sesiones, errores de red y resultados inciertos sin reintento, 401 y vencimiento durante una mutación, respuestas tardías, limpieza de contraseñas, cuentas no gestionables, PC, celular y teclado
- [x] Casos límite identificados (username que rompe la ruta, mayúsculas, email vacío, desactivar o restablecer con sesión abierta, eliminar cuenta que creó otras, dos sesiones, lista grande, 409 por carrera, 72 bytes en creación y restablecimiento, 500 por `null` o carrera, 422 antes de 403)
- [x] Alcance acotado con exclusiones explícitas (005 perfil y contraseña propios, SUPERADMIN también para restablecimiento por `/{username}`, rol, `username`, acciones masivas, exportaciones, paginación, usuarios de la app) y requisitos pospuestos RP-01 a RP-07 (RP-02 ahora = verificar una contraseña restablecida)
- [x] Dependencias y supuestos identificados (001 y 005 sin asumir implementación, DG-1 a DG-6 con trazabilidad a los contratos compartidos y auditoría previa del código, P1, P6/D5, PE-1 a PE-4 reutilizados, PG-1 a PG-3 nuevos)
- [x] Diferenciado qué bloquea una operación (nada con mocks), la integración real (P1 y la prueba real de autorización, SC-013) y producción (PE-1, P6/D5); PE-2 a PE-4 y PG-1 a PG-3 conservados con su impacto, sin marcarse resueltos
- [x] Requisitos FR-001 a FR-041 y criterios SC-001 a SC-014 numerados sin saltos ni duplicados (FR-035 a FR-040 restablecimiento; FR-041 cuentas no gestionables; SC-013 permisos reales; SC-014 usernames no gestionables)

## Contrato y trazabilidad

- [x] Cada endpoint documenta campos, validaciones, respuesta exitosa y errores reales; no se inventaron parámetros, paginación, filtros, rol editable ni capacidades que la API no tenga
- [x] Verificado por lectura contra `admin_router.py`, `admin_repository.py`, `core/security.py`, `auth_service.py`, `main.py`, `config.py`, `requirements.txt`, `tablaGeneralAdmin.sql` y `create_superadmin.py`; no se ejecutó la API
- [x] Autorización efectiva: `_require_superadmin` consulta la base en cada solicitud (observado por lectura del código, **no verificado con pruebas reales**); un cuerpo inválido puede dar 422 antes del 403, por lo que la aceptación exige "nunca lee ni muta" (SC-013) y no un 403 uniforme
- [x] Protección del SUPERADMIN (403 en `PATCH`/`DELETE`), rol fijo `Admin` en la creación y único SUPERADMIN por índice verificados; la protección no limita 005
- [x] `username` reservado "me" verificado: solo observable con espacios por la longitud mínima; unicidad exacta de `username` y email; 409 sin indicar cuál
- [x] Efecto de desactivar y eliminar sobre sesiones verificado en el código: no revoca tokens; el login nuevo y `GET /me` sí cambian; registrado como PE-2/PE-3 sin prometer revocación
- [x] Exposición de contraseñas en 422 (PE-1) reutilizada, bloqueo de producción (incluye el restablecimiento); el panel la descarta y declara que ocultarla no corrige el backend
- [x] Diferencias registradas: subrutas y menú de 001 sin definir; cliente solo `GET`; sin validación de formato de `username` (PG-1); 409 ambiguo (PG-2); `null` y carreras en `PATCH` (PG-3); `password` ajeno permitido por la API (Q-1 resuelta: incluido); P1 = "middleware presente; configuración de origen y verificación real pendientes" (las afirmaciones previas de que falta el middleware están desactualizadas); admin de `.env` no condicionado al entorno
- [x] Diferencias con las propuestas originales documentadas (DP-3 acotada, Q-1 de "no incluir" a "incluir", DP-4 y DP-6 parciales, texto del 409)

## Feature Readiness

- [x] Dependencias de 001 y 005 registradas sin redefinir sesión, rutas, layout, cliente ni módulos comunes; cambios mínimos DG-1 a DG-6 con propietario (sus documentos no se modificaron)
- [x] Solo SUPERADMIN; un Admin por URL no dispara consultas
- [x] Mutaciones sin repetición automática, con éxito solo tras confirmación y resultado incierto tratado con "Comprobar"
- [x] Constitution Principios I, II, III, IV, VII y VIII reflejados (v0.2.1)
- [x] `plan.md`, `tasks.md`, `research.md`, `data-model.md`, `quickstart.md` y `contracts/` de 006 no generados; sin código implementado; APIAdmin, ETL y artefactos de otros features sin modificar (solo `docs/features.md` para registrar 006)

## Notes

- **Operaciones soportadas hoy por la API**: listar, consultar, crear (siempre `Admin`), editar `email`, `password` y `is_active`, y eliminar; todas exclusivas del SUPERADMIN. En el panel, `password` se expone como acción separada de restablecimiento (GA6). No hay paginación, filtros, rol editable ni cambio de `username`.
- **Decisiones del usuario (2026-10-14)** registradas como confirmación del usuario, sin atribuir aprobación al equipo completo. La spec pasó por `/speckit-clarify` con esas 8 decisiones.
- **Decisiones abiertas**: ninguna de producto bloquea `/speckit-plan`. Condicional heredado: truncamiento a 72 bytes (PE-4), sin asumir.
- **Propuestas sin aprobar** (con valor por defecto conservador): DP-1 (campos visibles), DP-2 (foco en "Cancelar" del diálogo de eliminación), DP-3b (rechazar espacios, control y `\`; por defecto no), DP-4b (email opcional al crear), DP-5 ("Comprobar" con `GET` para crear/editar/eliminar inciertos), DP-6b (sin diálogo extra para desactivar).
- **Cambios necesarios en 001/005** (no aplicados): escritura `POST`/`PATCH`/`DELETE` del cliente, normalización sin `input`, activación del menú "Administradores", `PasswordField`, política de email compartida y lint.
- **Pendientes externos** (no resueltos): P1 (preflight de los tres métodos; bloquea integración real), P6/D5 y PE-1 (bloquean producción), PE-2 a PE-4, PG-1 a PG-3 y la prueba real de autorización.
- **Verificación de procedimiento**: los scripts de Spec Kit son solo de Bash y no corren en este equipo (WSL sin distribución); el directorio, la spec y `.specify/feature.json` se actualizaron a mano siguiendo `speckit-specify`. No existe `.specify/extensions.yml`, por lo que no hay hooks. Se seleccionó 006 tras comprobar que no había comandos activos sobre 005.
