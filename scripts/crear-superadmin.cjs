/**
 * Crea el PRIMER Superadministrador técnico en el proyecto REAL de Firebase.
 * (Los demás usuarios se crean desde la aplicación: Usuarios.)
 *
 *   npm run crear-superadmin -- --email soporte@hospital.pe --nombre "Nombre Apellido"
 *   npm run crear-superadmin -- --email ... --nombre "..." --clave "UnaClaveSegura2026"
 *
 * Requisitos:
 *   1. Consola Firebase > ⚙ Configuración del proyecto > Cuentas de servicio >
 *      "Generar nueva clave privada"  →  guardar como credenciales/service-account.json
 *   2. Authentication (correo/contraseña) y Firestore creados en el proyecto.
 *
 * Si no se indica --clave, se genera una contraseña temporal segura y se muestra una sola vez.
 * Además crea el registro del establecimiento "hsr-andahuaylas" si no existe (sin datos clínicos).
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const RAIZ = path.join(__dirname, '..');
const req = require('node:module').createRequire(path.join(RAIZ, 'functions', 'package.json'));

function argumento(nombre) {
  const i = process.argv.indexOf(`--${nombre}`);
  return i > -1 ? process.argv[i + 1] : undefined;
}

function salir(msg) {
  console.error(`\n✖ ${msg}\n`);
  process.exit(1);
}

// ---- Proyecto real (alias "prod" de .firebaserc) ----
const PROYECTO = JSON.parse(fs.readFileSync(path.join(RAIZ, '.firebaserc'), 'utf8')).projects?.prod;
if (!PROYECTO || PROYECTO.startsWith('demo-') || PROYECTO === 'SU-PROYECTO') salir('Configure el alias "prod" en .firebaserc con el ID real del proyecto.');
if (process.env.FIRESTORE_EMULATOR_HOST || process.env.FIREBASE_AUTH_EMULATOR_HOST) salir('Hay variables de emulador activas; este script es para el proyecto real.');

// ---- Credencial de la cuenta de servicio ----
const CREDENCIAL = process.env.GOOGLE_APPLICATION_CREDENTIALS || path.join(RAIZ, 'credenciales', 'service-account.json');
if (!fs.existsSync(CREDENCIAL)) salir(`No se encontró la clave de la cuenta de servicio en:\n  ${CREDENCIAL}\nDescárguela desde la Consola de Firebase (ver credenciales/LEEME.md).`);

// ---- Datos del usuario ----
const email = (argumento('email') || '').trim().toLowerCase();
const nombre = (argumento('nombre') || '').trim();
let clave = argumento('clave');
if (!/^\S+@\S+\.\S+$/.test(email)) salir('Indique un correo válido: --email usuario@dominio');
if (nombre.length < 3) salir('Indique el nombre: --nombre "Nombre Apellido"');
const claveGenerada = !clave;
if (claveGenerada) clave = crypto.randomBytes(12).toString('base64url') + 'A9!';
if (clave.length < 10) salir('La contraseña debe tener al menos 10 caracteres.');

const { initializeApp, cert } = req('firebase-admin/app');
const { getAuth } = req('firebase-admin/auth');
const { getFirestore, FieldValue } = req('firebase-admin/firestore');

const cuenta = JSON.parse(fs.readFileSync(CREDENCIAL, 'utf8'));
if (cuenta.project_id !== PROYECTO) salir(`La clave es del proyecto "${cuenta.project_id}", pero .firebaserc indica "${PROYECTO}".`);
initializeApp({ credential: cert(cuenta), projectId: PROYECTO });
const auth = getAuth();
const db = getFirestore();
const EST = 'hsr-andahuaylas';

(async () => {
  console.log(`Proyecto: ${PROYECTO}`);

  let usuario;
  let creado = false;
  try {
    usuario = await auth.getUserByEmail(email);
    console.log('• El correo ya existe en Authentication: se le asigna el rol de Superadministrador (no se cambia su contraseña).');
  } catch {
    usuario = await auth.createUser({ email, password: clave, displayName: nombre });
    creado = true;
    console.log('• Usuario creado en Authentication.');
  }

  await auth.setCustomUserClaims(usuario.uid, { rol: 'superadmin' });
  await db.doc(`usuarios/${usuario.uid}`).set({
    nombre, email, rol: 'superadmin', cargo: 'Superadministrador técnico', establecimientoId: null,
    activo: true, creadoPor: 'script:crear-superadmin', creadoEn: FieldValue.serverTimestamp(),
  }, { merge: true });
  console.log('• Rol "superadmin" asignado y perfil guardado en Firestore.');

  const est = db.doc(`establecimientos/${EST}`);
  if (!(await est.get()).exists) {
    await est.set({ nombre: 'Hospital Sub Regional de Andahuaylas', departamento: 'Apurímac', provincia: 'Andahuaylas',
      distrito: 'Andahuaylas', codigoRenipress: '', activo: true });
    console.log(`• Establecimiento "${EST}" creado (complete el código RENIPRESS desde la app).`);
  }

  await db.collection('auditoria').add({
    accion: 'crear_superadmin_inicial', actor: 'script', recurso: `usuarios/${usuario.uid}`,
    establecimientoId: null, fecha: FieldValue.serverTimestamp(),
  });

  console.log('\n✔ Listo. Ingrese al sistema con:');
  console.log(`   Correo:     ${email}`);
  if (creado && claveGenerada) {
    console.log(`   Contraseña: ${clave}   ← temporal: cámbiela con "¿Olvidó su contraseña?"`);
  } else if (creado) {
    console.log('   Contraseña: la indicada en --clave');
  }
  console.log('\nLuego, desde Usuarios, cree al Administrador CRED y a las enfermeras.');
  process.exit(0);
})().catch((e) => salir(e.message || String(e)));
