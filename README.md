# CRED ANDAHUAYLAS

**Sistema Integral de Control de Crecimiento y Desarrollo Infantil**
Hospital Sub Regional de Andahuaylas – Área de Enfermería – Apurímac, Perú

Aplicación web para registrar recién nacidos, atención neonatal, controles CRED, crecimiento, desarrollo, vacunas, hemoglobina, citas, alertas y estadísticas, con un portal para madres y padres.

> **Versión de desarrollo, no validada.** Las reglas clínicas (clasificación nutricional, ajuste de hemoglobina por altitud, esquema de vacunas y periodicidad de controles) están **pendientes de validación normativa y de Enfermería**. Ni el hospital ni el MINSA han aprobado el sistema.

---

## ▶ Cómo ejecutar el demo

El demo funciona **100 % en su computadora** con los emuladores de Firebase y **datos ficticios**. No necesita cuenta de Firebase ni internet, salvo para instalar las dependencias.

### Requisitos (una sola vez)

| Programa | Versión | Comprobar |
|---|---|---|
| Node.js | 22 o superior | `node -v` |
| Java (JDK) | 21 o superior (lo necesita el emulador de Firestore) | `java -version` |
| Firebase CLI | 13 o superior | `firebase --version` (si falta: `npm install -g firebase-tools`) |

### Pasos

```bash
# 1. Instalar dependencias (solo la primera vez)
npm run instalar
```

Abra **tres terminales** en la carpeta del proyecto:

| Terminal | Comando | Qué hace | Esperar a ver |
|---|---|---|---|
| 1 | `npm run emuladores` | Inicia Auth y Firestore locales | `All emulators ready!` |
| 2 | `npm run seed` | Crea el hospital, los usuarios demo y 5 niños **ficticios** | `Listo.` |
| 3 | `npm run app` | Inicia la aplicación web | `Local: http://localhost:4200/` |

Abra **http://localhost:4200** en el navegador e ingrese con uno de los usuarios demo.

> Los datos del emulador se borran al cerrarlo. Cada vez que vuelva a iniciar `npm run emuladores`, ejecute de nuevo `npm run seed`.
> El panel de los emuladores (para ver la base de datos) está en http://127.0.0.1:4000.

### 🔑 Usuarios y contraseñas del demo

**Acceso rápido:** en el demo, la pantalla de ingreso muestra los cuatro roles. Haga clic en uno y entra directamente, sin escribir nada. Si prefiere escribir el correo y la contraseña, use «Ingresar con correo y contraseña».

> En la versión real (`npm run build`, con su proyecto de Firebase) **no aparecen** estos botones: se inicia sesión con correo y contraseña de cuentas reales. Las cuentas demo solo existen en `environment.development.ts` y en el emulador.

Todos usan la misma contraseña: **`CredDemo2026!`**

| Rol | Correo | Qué puede ver |
|---|---|---|
| Superadministrador técnico | `superadmin@demo.cred` | Establecimientos, usuarios administradores y auditoría (**sin** datos clínicos) |
| Administrador CRED | `admin@demo.cred` | Todo lo clínico, estadísticas y reportes, usuarios, recomendaciones y auditoría |
| Enfermera / Profesional | `enfermera@demo.cred` | Registro de recién nacidos, libreta, controles, agenda y alertas |
| Madre / Padre | `familia@demo.cred` | Portal familiar: solo el niño vinculado |

> ⚠ Estas cuentas existen **solo en el emulador local**. Nunca use estas contraseñas en un proyecto real.

### Recorrido sugerido

1. **enfermera@demo.cred** → «Registrar recién nacido» → complete los 9 pasos → «Confirmar registro» (se genera el código, p. ej., `QUISPE-HUAMAN-20261216-0001`).
2. Abra la libreta del niño → pestaña «Controles» → registre peso y talla.
3. **admin@demo.cred** → «Estadísticas y reportes» → exporte CSV o Excel.
4. **familia@demo.cred** → vea la libreta del niño vinculado.

### Pruebas automáticas

```bash
npm test                                 # funciones + frontend
npm --prefix functions run test:reglas   # Security Rules (con los emuladores encendidos)
```

---

## 🧭 Dos formas de ejecutar el sistema

| | **Modo DEMO** | **Modo FIREBASE (real)** |
|---|---|---|
| Comando | `ng serve -c demo` (o `npm run app`) → http://localhost:4200 | **`ng serve`** (o `npm run app:firebase`) → http://localhost:4200 |
| Datos | Emuladores locales, datos **ficticios** | Proyecto **credenfermeria-aa94b** en la nube |
| Ingreso | Botones por rol (un clic) o correo y contraseña | Solo correo y contraseña de cuentas reales |
| Configuración | `environment.development.ts` | `environment.ts` → `firebase.config.ts` |
| Guards, reglas y funciones | Iguales | Iguales |

Las dos usan **el mismo código**: solo cambia la configuración. La versión publicada (`npm run build`) es la del modo Firebase.

---

## 🔥 Puesta en marcha del modo Firebase (una sola vez)

En la [Consola de Firebase](https://console.firebase.google.com/project/credenfermeria-aa94b):

1. **Authentication** → Comenzar → Método de acceso → habilitar **Correo electrónico/contraseña**.
2. **Firestore Database** → Crear base de datos → modo **producción** → ubicación **southamerica-east1**.
3. No se usan Storage ni Cloud Functions: el sistema funciona con el **plan gratuito Spark**.
4. **No hace falta el plan Blaze.** El rol de cada persona se guarda en `usuarios/{uid}` y las reglas de Firestore lo verifican en cada solicitud.

Luego, en la terminal:

```bash
firebase login                       # con la cuenta dueña del proyecto
npm run desplegar:reglas             # reglas de seguridad e índices
npm run desplegar:funciones          # código único, usuarios, vinculaciones y auditoría
```

**Primer Superadministrador** (solo una vez). Opción rápida, con la sesión del Firebase CLI de la cuenta dueña del proyecto:

```bash
npm run asignar-rol -- --email superadmin@hospital.pe --rol superadmin --nombre "Superadministrador" --cuenta CUENTA_DUEÑA@gmail.com
# agregue --clave "..." si el usuario aún no existe en Authentication
```

Opción con clave de cuenta de servicio:

1. Consola → ⚙ Configuración del proyecto → **Cuentas de servicio** → *Generar nueva clave privada*.
2. Guárdela como `credenciales/service-account.json` (ver [credenciales/LEEME.md](credenciales/LEEME.md)).
3. Ejecute:
   ```bash
   npm run crear-superadmin -- --email su-correo@dominio.com --nombre "Nombre Apellido"
   ```
4. Ingrese con `ng serve` (http://localhost:4200). Desde **Usuarios**, cree al Administrador CRED; él crea a las enfermeras y las cuentas de las familias.
5. Borre `credenciales/service-account.json` cuando termine.

Para publicar la web: `npm run desplegar` → https://credenfermeria-aa94b.web.app

---

## 🔧 Dónde poner la API key de Firebase

Todo está en la carpeta **`src/environments/`**. **Solo hay que editar un archivo:**

```
src/environments/
├── firebase.config.ts           🔑 AQUÍ se pegan la apiKey y los datos del proyecto Firebase
├── entorno.ts                   Tipo común de los entornos (no editar)
├── environment.ts               Producción: toma las claves de firebase.config.ts (no editar)
└── environment.development.ts   Demo local con emuladores y acceso rápido por rol (no editar)
```

1. En la [Consola de Firebase](https://console.firebase.google.com), abra **⚙ Configuración del proyecto → General → Tus apps → App web (</>) → Configuración del SDK → Configuración**.
2. Copie `apiKey`, `authDomain`, `projectId`, `storageBucket`, `messagingSenderId` y `appId` en `firebase.config.ts`, reemplazando `PEGUE_AQUI…` y `SU-PROYECTO`.
3. En [`.firebaserc`](.firebaserc), cambie `"prod": "SU-PROYECTO"` por el ID de su proyecto.

| Comando | Configuración que usa |
|---|---|
| `ng serve -c demo` / `npm run app` | `environment.development.ts`: emuladores locales, no necesita la API key |
| `ng serve` / `npm run app:firebase` | `environment.ts` → `firebase.config.ts`: proyecto real (versión limpia) |
| `npm run build` | `environment.ts` → `firebase.config.ts`: proyecto real |
| `npm run desplegar` | Compila y publica en el proyecto `prod` de `.firebaserc` (solo con autorización) |

Si se compila para producción sin pegar las claves, la consola del navegador muestra: *«falta configurar Firebase…»*.

La guía completa de publicación está en el [Manual de despliegue](docs/MANUAL_DE_DESPLIEGUE_FIREBASE.md).

---

## 📁 Estructura del proyecto

```
enfermeria2/
├── src/                              Código de la aplicación Angular
│   ├── app/
│   │   ├── app.ts · app.config.ts · app.routes.ts
│   │   ├── core/                     Lógica central (una sola instancia)
│   │   │   ├── config/               firebase.ts: inicialización de Firebase
│   │   │   ├── constants/            catalogos.ts: listas (vacunas, servicios, etc.)
│   │   │   ├── guards/               auth, rol, invitado, inicio, cambios-sin-guardar (.guard.ts)
│   │   │   ├── models/               models.ts: interfaces de datos
│   │   │   ├── services/             auth.service.ts, datos.service.ts, sesion.ts
│   │   │   └── utils/                fechas.ts (edad exacta y corregida), nino.utils.ts
│   │   ├── layout/shell/             Menú lateral y encabezado
│   │   ├── shared/components/        Componentes reutilizables
│   │   │   ├── graficos/             grafico-barras, grafico-linea, escala
│   │   │   ├── icono/
│   │   │   └── logo-hospital/
│   │   └── pages/                    Una carpeta por pantalla (.ts + .html + .scss)
│   │       ├── login/  panel/  ninos/  registro/  alertas/  agenda/
│   │       ├── libreta/              (+ components/registros-tabla)
│   │       ├── estadisticas/         (+ utils/indicadores)
│   │       └── familia/  recomendaciones/  usuarios/  establecimientos/  auditoria/
│   ├── environments/                 🔑 firebase.config.ts: API key de Firebase
│   ├── index.html · main.ts
│   └── styles.scss                   Estilos globales e identidad visual
├── public/                           Archivos estáticos (favicon, logo/)
├── functions/                        Solo pruebas de reglas (test/). El código de funciones ya no se despliega
├── scripts/                          seed-emulador.cjs (datos demo) · crear-superadmin.cjs (proyecto real)
├── credenciales/                     Clave de la cuenta de servicio (solo local, no se comparte)
├── docs/                             Documentación técnica, normativa y manuales
├── angular.json · tsconfig*.json     Configuración de Angular
├── package.json                      Dependencias y comandos (npm run …)
├── firestore.rules                   Reglas de seguridad (toda la lógica protegida)
└── firebase.json · .firebaserc       Configuración de Firebase
```

## Logotipo

El logotipo oficial del hospital está en `public/logo/logo-hospital.png`. Se usa en la pantalla de ingreso, el menú lateral y la pestaña del navegador. Para cambiarlo, reemplace el archivo manteniendo el nombre.

## Documentación

- [Arquitectura](docs/ARQUITECTURA.md) · [Modelo de datos](docs/MODELO_DE_DATOS.md) · [Roles y permisos](docs/ROLES_Y_PERMISOS.md)
- [Seguridad y privacidad](docs/SEGURIDAD_Y_PRIVACIDAD.md) · [Documentación normativa CRED](docs/DOCUMENTACION_NORMATIVA_CRED.md) · [Reglas clínicas](docs/REGLAS_CLINICAS.md)
- [Pendientes de validación de Enfermería](docs/PENDIENTES_VALIDACION_ENFERMERIA.md) · [Identidad visual](docs/IDENTIDAD_VISUAL.md)
- [Manual de instalación](docs/MANUAL_DE_INSTALACION.md) · [Manual de despliegue en Firebase](docs/MANUAL_DE_DESPLIEGUE_FIREBASE.md)
- [Plan de pruebas](docs/PLAN_DE_PRUEBAS.md) · [Historial de cambios](docs/HISTORIAL_DE_CAMBIOS.md)
