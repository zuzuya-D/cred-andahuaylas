# Historial de cambios

## 0.3.0 – 2026-12-16 · Plan gratuito (Spark), sin Cloud Functions

- El rol ya no va en *custom claims*: se guarda en `usuarios/{uid}` y `firestore.rules` lo lee en cada solicitud.
- Alta de usuarios desde la app: la cuenta se crea con una instancia secundaria de Firebase (no cierra la sesión del administrador) y las reglas validan quién puede asignar cada rol.
- Cuentas creadas en la consola: aparecen solas en `usuarios` como **pendientes** al primer ingreso; el Superadministrador les asigna el rol.
- Confirmación del registro y código visible en una transacción del cliente; las reglas verifican correlativo exacto (+1), fecha de nacimiento en hora de Lima, formato y unicidad. Cambio de código solo por el Administrador CRED, con motivo.
- Vinculación familiar y revocación con reglas (solo cuentas con rol familia del mismo establecimiento).
- Auditoría escrita en la misma escritura atómica que cada cambio; solo se agrega, nunca se edita ni se borra.
- Se quitaron Cloud Functions y Storage de `firebase.json`. Lógica de código y alertas copiada a `src/app/core/utils/`.
- Filtro de usuarios: el Administrador CRED ya no ve la opción «Superadministrador».
- Pruebas: 38 de la app y 29 de reglas (incluye intentos de autoasignarse rol, saltarse el correlativo y alterar la auditoría). Flujo completo probado en emuladores.
- Limitación conocida: sin servidor, una cuenta desactivada aún puede iniciar sesión en Authentication, pero la app la rechaza y las reglas le niegan todo dato. La auditoría la escribe el cliente: las reglas impiden falsificar el autor o modificarla, pero no obligan a registrarla.

## 0.2.2 – 2026-12-16

- Nueva función `registrarUsuarioNuevo` (disparador de Authentication): toda cuenta creada fuera de la app, por ejemplo en la consola de Firebase, aparece sola en `usuarios/{uid}` como **pendiente de rol** (`rol: null`, `activo: false`). Sin rol no accede a ningún dato.
- `actualizarUsuario` permite al Superadministrador (y solo a él) asignar rol, establecimiento, nombre y cargo a una cuenta pendiente. Queda registrado en auditoría (`asignar_rol_pendiente`).
- Página Usuarios: sección «Cuentas pendientes de rol» con el botón «Asignar rol».
- Probado en emuladores: el perfil se crea solo, la asignación aplica los claims y un Administrador CRED es rechazado.
- En el proyecto real requiere el plan Blaze y desplegar las funciones (`npm run desplegar:funciones`).

## 0.2.1 – 2026-12-16

- Publicadas en **credenfermeria-aa94b** las reglas de Firestore y los índices.
- `scripts/asignar-rol.cjs` (`npm run asignar-rol`): asigna el rol y crea el perfil usando la sesión del Firebase CLI, sin clave de cuenta de servicio.
- Creado el primer Superadministrador (`superadmin@hospital.pe`) y el establecimiento `hsr-andahuaylas`. Verificado el ingreso en la versión limpia (`ng serve`).
- Pendiente: plan Blaze y despliegue de Cloud Functions (necesarias para crear usuarios desde la app y confirmar registros).

## 0.2.0 – 2026-12-16

- Conexión con el proyecto real **credenfermeria-aa94b** (`src/environments/firebase.config.ts`, alias `prod` en `.firebaserc`). Google Analytics no se activa.
- Dos modos con el mismo código: **demo** (`npm run app`, emuladores y acceso por rol) y **Firebase** (`npm run app:firebase`, ingreso limpio con correo y contraseña). El modo demo se conserva.
- `scripts/crear-superadmin.cjs` y carpeta `credenciales/` para crear el primer Superadministrador. Scripts `desplegar:reglas` y `desplegar:funciones`.
- Mensajes claros si Firebase no tiene habilitado el correo/contraseña o si la apiKey es inválida.
- Verificado contra el proyecto real: la app se conecta; Authentication aún no tiene habilitado el correo/contraseña.

## 0.1.4 – 2026-12-16

- Logotipo oficial del hospital: versión circular con fondo transparente (`public/logo/logo-hospital.png`), también como ícono de la pestaña; el original se conserva.
- Acceso rápido por rol en la pantalla de ingreso, **solo en el demo** (`environment.development.ts`). En producción, `demo: null`: inicio de sesión normal con correo y contraseña. Verificado que la compilación de producción no contiene las cuentas ni la contraseña demo.
- Tipo común `Entorno` (`src/environments/entorno.ts`) para ambos entornos.

## 0.1.3 – 2026-12-16

- Guards: un archivo por guard en `core/guards/` (`authGuard`, `rolGuard`, `invitadoGuard`, `inicioGuard`) y uno nuevo, `cambiosSinGuardarGuard`, en el registro del recién nacido (también avisa al cerrar o recargar la pestaña).
- Clase abstracta `Sesion` para que los guards no dependan de Firebase; 11 pruebas nuevas (30 en total en el frontend).
- Verificado en el navegador: aviso de cambios sin guardar (cancelar y aceptar) y redirección por rol.

## 0.1.2 – 2026-12-16

- Proyecto Angular en la raíz (estructura estándar: `src/app/`, `public/`, `angular.json` y `package.json` en la raíz). Ya no existe la carpeta intermedia `app/`.
- Claves de Firebase separadas en `src/environments/firebase.config.ts`; alias `prod` en `.firebaserc`; `functions/.env.example`; scripts `instalar`, `test:reglas` y `desplegar`.
- `firebase.json`: Hosting publica `dist/cred-andahuaylas/browser`.

## 0.1.1 – 2026-12-16

- Estructura Angular: `core/` dividido en config, constants, guards, models, services y utils; `layout/shell/`; `shared/components/` (un componente por carpeta); cada pantalla con sus archivos `.ts`, `.html` y `.scss` (ya no hay plantillas dentro del `.ts`).
- `graficos.ts` se separó en `grafico-barras`, `grafico-linea` y `escala`; `nombreCompleto` pasó a `core/utils/nino.utils.ts`.
- `environments/`: instrucciones para pegar la API key de Firebase (producción) y aviso de que la configuración del demo es ficticia.
- README: cómo ejecutar el demo paso a paso, usuarios y contraseñas, y la estructura del proyecto. Nuevo script `npm run instalar`.
- Verificado: compilación de TypeScript sin errores, 19/19 pruebas, compilación de producción correcta y pantallas funcionando en el navegador.

## 0.1.0 – 2026-12-16

**Fase 1: auditoría.** La carpeta del proyecto estaba vacía; no había avances que conservar (ver `AUDITORIA_FASE1.md`).

**Fases 3 a 18: primera versión funcional en el emulador.**

- Proyecto Angular 22 + Firebase (Auth, Firestore, Functions, Storage, Hosting).
- Identidad visual institucional, inicio de sesión con espacio reservado para el logotipo oficial, recuperación de contraseña y cierre por inactividad.
- Cuatro roles con custom claims, guards de navegación y Security Rules.
- Asistente de registro del recién nacido en 9 pasos, con borradores y reutilización de la madre o el padre por DNI.
- Código único `APELLIDO_MADRE-APELLIDO_PADRE-FECHA-NÚMERO` asignado en transacción, con ID interno aleatorio y corrección autorizada.
- Libreta digital con 13 pestañas para el personal y 7 para la familia.
- Controles CRED (longitud o talla), crecimiento con gráficos, desarrollo, vacunas, hemoglobina (observada; ajuste pendiente), alimentación, suplementación, citas y evoluciones.
- Alertas automáticas (bajo peso, prematuridad) y manuales, con estados, derivación e historial.
- Agenda: hoy, próximas, vencidas, inasistencias e historial; reprogramación.
- Portal familiar con vinculación verificada.
- Estadísticas y reportes con filtros e indicadores con fórmula; exportación CSV, Excel y PDF.
- Usuarios, establecimientos, recomendaciones educativas con fuente y auditoría.
- Pruebas automatizadas: 44 (8 de funciones, 19 del frontend y 17 de reglas).
- Documentación inicial.

Se corrigieron durante la prueba: guards que usaban `inject()` después de `await`, la marca «padre después» que se perdía al recargar el borrador y las divisiones decimales en los ejes de conteo.
