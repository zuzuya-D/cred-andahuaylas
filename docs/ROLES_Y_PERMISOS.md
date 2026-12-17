# Roles y permisos

Los roles se guardan en el documento `usuarios/{uid}` (`rol`, `establecimientoId`, `activo`) y las reglas de Firestore los leen en **cada** solicitud (plan gratuito Spark, sin Cloud Functions). **Ningún usuario puede escribir su propio perfil**: solo el Superadministrador (superadmin y Administrador CRED) y el Administrador CRED (enfermera y familia de su establecimiento). Desactivar una cuenta (`activo: false`) le quita el acceso de inmediato.

| Función | Superadmin técnico | Administrador CRED | Enfermera / Profesional | Madre / Padre |
|---|:-:|:-:|:-:|:-:|
| Establecimientos | ✔ | – | – | – |
| Crear usuarios Superadmin / Administrador CRED | ✔ | – | – | – |
| Crear usuarios Enfermera / Familia | – | ✔ | – | – |
| Activar o desactivar usuarios (no a sí mismo) | ✔ (sus roles) | ✔ (sus roles) | – | – |
| Auditoría | ✔ todo | ✔ su establecimiento | – | – |
| Acceso clínico (niños, controles, etc.) | **No** | ✔ | ✔ | Solo niños vinculados |
| Registrar recién nacido, controles, Hb, vacunas, desarrollo | – | ✔ | ✔ | – |
| Confirmar registro (genera el código) | – | ✔ | ✔ | – |
| Actualizar el código visible (con motivo) | – | ✔ | – | – |
| Gestionar alertas y derivaciones | – | ✔ | ✔ | – |
| Vincular una cuenta familiar (DNI verificado) | – | ✔ | ✔ | – |
| Revocar una vinculación | – | ✔ | – | – |
| Estadísticas, reportes y exportaciones | – | ✔ | – | – |
| Recomendaciones educativas (con fuente) | – | ✔ publica | – | ✔ lee |
| Libreta: controles, vacunas, citas, desarrollo | – | ✔ | ✔ | ✔ lectura |
| Hemoglobina | – | ✔ | ✔ | Solo resultados autorizados (`visibleFamilia`) |
| Alertas, alimentación, suplementación, evoluciones | – | ✔ | ✔ | – |

No existe un rol separado de Jefa de Enfermería, según lo indicado.

La implementación está en `firestore.rules` (base de datos), `src/app/core/services/datos.service.ts` (matriz `ROLES_ADMINISTRABLES`) y `src/app/app.routes.ts` (navegación). La navegación solo ordena la interfaz; **la seguridad real está en las reglas y en el servidor**.

## Cuentas creadas fuera de la app

Si alguien crea una cuenta directamente en Firebase Authentication (consola), su perfil se crea en `usuarios/{uid}` la **primera vez que ingresa**, como `estado: pendiente`, `rol: null` y `activo: false` (las reglas solo permiten ese autorregistro). Sin rol no accede a nada. Solo el **Superadministrador** puede asignarle un rol (superadmin, admin_cred o enfermera) desde **Usuarios → Cuentas pendientes de rol**.

## Guards de navegación (`src/app/core/guards/`)

| Guard | Archivo | Uso |
|---|---|---|
| `authGuard` | `auth.guard.ts` | Estructura principal: exige sesión iniciada; sin sesión → `/ingresar` |
| `rolGuard` | `rol.guard.ts` | Cada pantalla: solo los roles de `data.roles`; otro rol → su página de inicio |
| `invitadoGuard` | `invitado.guard.ts` | `/ingresar`: solo sin sesión; con sesión → su inicio |
| `inicioGuard` | `inicio.guard.ts` | Ruta raíz `/`: envía a cada rol a su inicio (panel o portal familiar) |
| `cambiosSinGuardarGuard` | `cambios-sin-guardar.guard.ts` | Registro del recién nacido: pide confirmación antes de salir con cambios sin guardar (también al cerrar o recargar la pestaña) |

Los guards dependen de la clase abstracta `Sesion` (`core/services/sesion.ts`), implementada por `AuthService`. Así se prueban sin Firebase (`guards.spec.ts`, 11 pruebas).
