/**
 * Asigna un rol a un usuario que YA EXISTE en Authentication del proyecto REAL
 * y crea su perfil en Firestore, usando la sesión del Firebase CLI
 * (no necesita la clave de cuenta de servicio).
 *
 *   npm run asignar-rol -- --email superadmin@hospital.pe --rol superadmin --nombre "Superadministrador" --cuenta dueño@gmail.com
 *
 *   --rol      superadmin | admin_cred | enfermera   (por defecto: superadmin)
 *   --est      establecimiento (obligatorio salvo superadmin; por defecto hsr-andahuaylas)
 *   --cuenta   cuenta de Google del Firebase CLI con acceso al proyecto (ver `firebase login:list`)
 *   --clave    si el usuario NO existe, lo crea con esta contraseña (mínimo 10 caracteres)
 *
 * Uso previsto: el PRIMER superadministrador. Los demás usuarios se crean desde la app (Usuarios).
 */
const fs = require('node:fs');
const path = require('node:path');
const { execSync } = require('node:child_process');

const RAIZ = path.join(__dirname, '..');
const arg = (n) => { const i = process.argv.indexOf(`--${n}`); return i > -1 ? process.argv[i + 1] : undefined; };
const salir = (m) => { console.error(`\n✖ ${m}\n`); process.exit(1); };

const PROYECTO = JSON.parse(fs.readFileSync(path.join(RAIZ, '.firebaserc'), 'utf8')).projects?.prod;
if (!PROYECTO || PROYECTO.startsWith('demo-') || PROYECTO === 'SU-PROYECTO') salir('Configure el alias "prod" en .firebaserc.');

const email = (arg('email') || '').trim().toLowerCase();
const rol = arg('rol') || 'superadmin';
const nombre = (arg('nombre') || '').trim() || email;
const est = rol === 'superadmin' ? null : (arg('est') || 'hsr-andahuaylas');
const cuentaCli = arg('cuenta');
const clave = arg('clave');
if (clave !== undefined && clave.length < 10) salir('La contraseña debe tener al menos 10 caracteres.');
if (!/^\S+@\S+\.\S+$/.test(email)) salir('Indique --email del usuario.');
if (!['superadmin', 'admin_cred', 'enfermera'].includes(rol)) salir('Rol no válido (superadmin, admin_cred o enfermera).');

// ---- Token de acceso desde la sesión del Firebase CLI (no se muestra ni se guarda) ----
async function token() {
  const lib = path.join(execSync('npm root -g').toString().trim(), 'firebase-tools', 'lib');
  const auth = require(path.join(lib, 'auth.js'));
  const apiv2 = require(path.join(lib, 'apiv2.js'));
  const cuenta = cuentaCli ? auth.findAccountByEmail(cuentaCli) : auth.getGlobalDefaultAccount();
  if (!cuenta) salir(`La cuenta ${cuentaCli ?? '(predeterminada)'} no tiene sesión en el Firebase CLI. Ejecute: firebase login:add`);
  apiv2.setRefreshToken(cuenta.tokens.refresh_token);
  return apiv2.getAccessToken();
}

let TOKEN;
async function api(metodo, url, cuerpo) {
  const r = await fetch(url, {
    method: metodo,
    headers: { Authorization: `Bearer ${TOKEN}`, 'Content-Type': 'application/json', 'X-Goog-User-Project': PROYECTO },
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  const datos = await r.json().catch(() => ({}));
  if (!r.ok && r.status !== 404) throw new Error(`${metodo} ${url.split('?')[0]} → ${r.status} ${datos.error?.message ?? ''}`);
  return { status: r.status, datos };
}

// Conversión simple a campos de Firestore REST
const valor = (v) => v === null ? { nullValue: null }
  : typeof v === 'boolean' ? { booleanValue: v }
  : v instanceof Date ? { timestampValue: v.toISOString() }
  : { stringValue: String(v) };
const campos = (o) => ({ fields: Object.fromEntries(Object.entries(o).map(([k, v]) => [k, valor(v)])) });

const IDT = `https://identitytoolkit.googleapis.com/v1/projects/${PROYECTO}`;
const FS = `https://firestore.googleapis.com/v1/projects/${PROYECTO}/databases/(default)/documents`;

(async () => {
  console.log(`Proyecto: ${PROYECTO}`);
  TOKEN = await token();

  // 1. Buscar el usuario en Authentication
  const { datos } = await api('POST', `${IDT}/accounts:lookup`, { email: [email] });
  let uid = datos.users?.[0]?.localId;
  if (uid) {
    console.log(`• Usuario encontrado (uid ${uid}).`);
  } else if (clave) {
    const nuevo = await api('POST', `${IDT}/accounts`, { email, password: clave, displayName: nombre });
    uid = nuevo.datos.localId;
    console.log(`• Usuario creado en Authentication (uid ${uid}).`);
  } else {
    salir(`No existe ${email} en Authentication. Créelo en la consola o agregue --clave para crearlo.`);
  }

  // 2. Rol en el token (custom claims)
  const claims = est ? { rol, est } : { rol };
  await api('POST', `${IDT}/accounts:update`, { localId: uid, customAttributes: JSON.stringify(claims) });
  console.log(`• Rol asignado: ${JSON.stringify(claims)}`);

  // 3. Perfil en Firestore
  await api('PATCH', `${FS}/usuarios/${uid}`, campos({
    nombre, email, rol, cargo: rol === 'superadmin' ? 'Superadministrador técnico' : rol === 'admin_cred' ? 'Administrador CRED' : 'Enfermera / Profesional',
    establecimientoId: est, activo: true, creadoPor: 'script:asignar-rol', creadoEn: new Date(),
  }));
  console.log(`• Perfil guardado en usuarios/${uid}.`);

  // 4. Establecimiento base (sin datos clínicos)
  const e = await api('GET', `${FS}/establecimientos/hsr-andahuaylas`);
  if (e.status === 404) {
    await api('PATCH', `${FS}/establecimientos/hsr-andahuaylas`, campos({
      nombre: 'Hospital Sub Regional de Andahuaylas', departamento: 'Apurímac', provincia: 'Andahuaylas',
      distrito: 'Andahuaylas', codigoRenipress: '', activo: true,
    }));
    console.log('• Establecimiento "hsr-andahuaylas" creado.');
  }

  // 5. Auditoría
  await api('POST', `${FS}/auditoria`, campos({
    accion: 'asignar_rol_inicial', actor: 'script', recurso: `usuarios/${uid}`, establecimientoId: est, detalle: rol, fecha: new Date(),
  }));

  console.log(`\n✔ Listo. ${email} ya puede ingresar como ${rol}. Si tenía la sesión abierta, cierre sesión y vuelva a ingresar.`);
})().catch((e) => salir(e.message || String(e)));
