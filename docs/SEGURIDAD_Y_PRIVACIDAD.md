# Seguridad y privacidad

Marco: Ley N.º 29733, Ley de Protección de Datos Personales, y su reglamento vigente. Los datos de salud son datos sensibles. **La revisión legal del reglamento vigente está pendiente** (ver PENDIENTES_VALIDACION_ENFERMERIA.md).

## Medidas implementadas

| Medida | Dónde |
|---|---|
| Autenticación obligatoria (correo y contraseña) | Firebase Auth |
| Sesión por pestaña (`browserSessionPersistence`) y cierre automático tras 30 min de inactividad | `auth.service.ts` |
| Mensajes de error que no revelan si un correo existe | `auth.service.ts` |
| RBAC con el rol en `usuarios/{uid}`, verificado por las reglas en cada solicitud; nadie escribe su propio perfil | `firestore.rules` |
| Autorización en el servidor: Security Rules por rol y establecimiento | `firestore.rules` |
| El superadministrador técnico **no** tiene acceso clínico | `firestore.rules` (probado) |
| Código y estado del niño asignados solo por el servidor | reglas + `confirmarRegistro` |
| Sin borrado físico de registros confirmados; correcciones con motivo | reglas (probado) |
| Sello de autoría obligatorio (`actualizadoPor` = usuario autenticado) | reglas (probado) |
| Auditoría automática de cada escritura clínica: guarda campos y motivo, **no copia valores clínicos** | triggers `auditar*` |
| Vinculación familiar solo tras verificación presencial del documento | `vincularFamiliar` |
| La familia ve solo la hemoglobina autorizada; no ve alertas | reglas (probado) |
| QR con token aleatorio: no contiene datos y solo funciona con sesión de personal del mismo establecimiento | `libreta.ts`, `ninos-lista.ts` |
| Reportes agregados, sin identificar a los niños; recomendación de no publicar celdas con n < 5 | `estadisticas` |
| Storage: solo PDF e imágenes, máx. 10 MB, por establecimiento, sin borrado | `storage.rules` |
| Encabezados HTTP: HSTS, nosniff, X-Frame-Options DENY, Referrer-Policy | `firebase.json` |
| App Check (reCAPTCHA Enterprise) preparado; se activa con `EXIGIR_APP_CHECK=true` | `firebase.ts`, functions |
| `noindex` para buscadores | `index.html` |
| Desarrollo con proyecto `demo-` y datos ficticios | emuladores |

## Pendiente antes de producción

- Activar App Check y la verificación de correo.
- Definir la política de contraseñas y, de ser posible, MFA para el personal.
- Respaldos programados de Firestore (export diario a Cloud Storage) y un procedimiento probado de recuperación.
- Registrar el banco de datos personales ante la Autoridad Nacional de Protección de Datos Personales, si corresponde (consulta legal).
- Consentimiento informado para el portal familiar y el uso de datos.
- Política de retención y acuerdos de confidencialidad con el personal.
- Usar siempre datos ficticios en las pruebas, nunca datos reales.
