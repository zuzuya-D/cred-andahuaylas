# Plan de pruebas

Todas las pruebas usan **datos ficticios**.

## Automatizadas

| Suite | Archivo | Qué verifica | Resultado 2026-12-16 |
|---|---|---|---|
| Código único | `functions/src/codigo.test.ts` | normalización (tildes, Ñ, primer apellido), marcadores NR/SM, fecha en hora de Lima, formato y secuencia inválida | 8/8 ✔ |
| Alertas al nacer | mismo archivo | límites 2499/2500 g y 36/37 sem | incluido ✔ |
| Guards | `src/app/core/guards/guards.spec.ts` | sesión requerida, acceso por rol (enfermera, superadmin, familia), invitado, raíz, cambios sin guardar | 11/11 ✔ |
| Edad y fechas | `src/app/core/utils/fechas.spec.ts` | edad exacta, fin de mes, bisiesto, zona horaria de Lima, edad corregida, conversión de fechas | 9/9 ✔ |
| Indicadores | `src/app/pages/estadisticas/utils/indicadores.spec.ts` | proporción con numerador y denominador, división entre 0, rangos de periodo (año, trimestre, mes), conteos, grupos de edad, CSV | 10/10 ✔ |
| Security Rules | `functions/test/reglas.test.ts` | 17 casos: anónimo, escritura de usuarios, contadores y auditoría, aislamiento por establecimiento, borrador sin código, inmutabilidad de código y estado, motivo obligatorio, autoría, no borrado, cierre de alerta con justificación, consultas de grupo, superadmin sin acceso clínico, familia vinculada o no, Hb autorizada, alertas ocultas | 17/17 ✔ |

## Prueba funcional en el navegador (2026-12-16, emulador)

| Flujo | Resultado |
|---|---|
| Inicio de sesión de enfermera, admin y familia; redirección por rol | ✔ |
| Registro de recién nacido en 9 pasos, con borrador guardado en Firestore | ✔ |
| Confirmación → código `QUISPE-HUAMAN-20261216-0001` asignado por el servidor | ✔ |
| Alerta automática de bajo peso (2400 g) y cita del primer control creadas | ✔ |
| Libreta digital: resumen, QR, registro de control con edad e IMC | ✔ |
| Estadísticas del Administrador CRED: indicadores con fórmula y gráficos | ✔ |
| Portal familiar: solo el niño vinculado; gráfico con tooltip (fecha, edad, unidad, fuente) | ✔ |

## Pendiente de probar

- Concurrencia real del correlativo (varias confirmaciones simultáneas). La transacción lo garantiza por diseño, pero falta una prueba de carga.
- Exportación a Excel, CSV y PDF en distintos navegadores (construidas, sin probar con clic).
- Creación de usuarios y vinculación familiar desde la interfaz (las funciones están desplegadas en el emulador; falta la prueba en navegador).
- Diseño adaptable en tablet y teléfono (CSS preparado, sin revisión en dispositivos reales).
- Accesibilidad con lector de pantalla.
- Casos de referencia OMS para puntajes Z (cuando se implementen).
