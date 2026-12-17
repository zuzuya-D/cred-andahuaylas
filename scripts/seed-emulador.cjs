/**
 * Carga datos de DEMOSTRACIÓN en el Firebase Emulator Suite (nunca en producción).
 *
 *   node scripts/seed-emulador.cjs              -> establecimiento + 4 usuarios de prueba
 *   node scripts/seed-emulador.cjs --ejemplos   -> además, niños FICTICIOS con controles
 *
 * Todos los datos son inventados y están marcados con datosFicticios: true.
 */
process.env.FIRESTORE_EMULATOR_HOST ??= '127.0.0.1:8080';
process.env.FIREBASE_AUTH_EMULATOR_HOST ??= '127.0.0.1:9099';
const PROYECTO = 'demo-cred-andahuaylas';
if (!PROYECTO.startsWith('demo-')) throw new Error('Este script solo se ejecuta contra proyectos demo del emulador.');

const path = require('node:path');
const req = require('node:module').createRequire(path.join(__dirname, '..', 'functions', 'package.json'));
const { initializeApp } = req('firebase-admin/app');
const { getAuth } = req('firebase-admin/auth');
const { getFirestore, Timestamp, FieldValue } = req('firebase-admin/firestore');
const { construirPrefijo, fechaClave, formatearCodigo } = require(path.join(__dirname, '..', 'functions', 'lib', 'codigo.js'));

initializeApp({ projectId: PROYECTO });
const auth = getAuth();
const db = getFirestore();
const EST = 'hsr-andahuaylas';
const CLAVE = 'CredDemo2026!';

const USUARIOS = [
  { email: 'superadmin@demo.cred', nombre: 'Soporte Técnico (demo)', rol: 'superadmin', cargo: 'Ingeniería de Sistemas' },
  { email: 'admin@demo.cred', nombre: 'Lic. Rosa Demo Admin', rol: 'admin_cred', cargo: 'Administrador CRED', est: EST },
  { email: 'enfermera@demo.cred', nombre: 'Lic. Ana Demo Enfermera', rol: 'enfermera', cargo: 'Lic. en Enfermería', est: EST },
  { email: 'familia@demo.cred', nombre: 'María Demo Familia', rol: 'familia', cargo: '', est: EST },
];

async function usuarios() {
  const uids = {};
  for (const u of USUARIOS) {
    let reg;
    try { reg = await auth.getUserByEmail(u.email); } catch { reg = await auth.createUser({ email: u.email, password: CLAVE, displayName: u.nombre }); }
    await auth.setCustomUserClaims(reg.uid, u.est ? { rol: u.rol, est: u.est } : { rol: u.rol });
    await db.doc(`usuarios/${reg.uid}`).set({ nombre: u.nombre, email: u.email, rol: u.rol, cargo: u.cargo, establecimientoId: u.est ?? null,
      activo: true, creadoPor: 'seed', creadoEn: FieldValue.serverTimestamp() });
    uids[u.rol] = reg.uid;
  }
  return uids;
}

const lima = (s) => Timestamp.fromDate(new Date(`${s}T12:00:00-05:00`));
const diasAtras = (d) => { const x = new Date(); x.setDate(x.getDate() - d); return x; };

async function ejemplos(uids) {
  const enf = uids.enfermera;
  const sello = { actualizadoPor: enf, actualizadoEn: FieldValue.serverTimestamp() };
  const casos = [
    { nom: 'Prueba Uno', m: 'Quispe', p: 'Huamán', sexo: 'F', dias: 320, peso: 3150, eg: 39, com: 'Talavera', dis: 'Talavera', alt: 2820 },
    { nom: 'Prueba Dos', m: 'Ccoyllo', p: null, sexo: 'M', dias: 200, peso: 2350, eg: 36, com: 'San Jerónimo', dis: 'San Jerónimo', alt: 2950 },
    { nom: 'Prueba Tres', m: 'Huamaní', p: 'Rojas', sexo: 'F', dias: 95, peso: 2980, eg: 38, com: 'Andahuaylas', dis: 'Andahuaylas', alt: 2926 },
    { nom: 'Prueba Cuatro', m: 'Palomino', p: 'Ñahui', sexo: 'M', dias: 40, peso: 3420, eg: 40, com: 'Pacucha', dis: 'Pacucha', alt: 3100 },
    { nom: 'Prueba Cinco', m: 'Quispe', p: 'Huamán', sexo: 'M', dias: 10, peso: 2780, eg: 38, com: 'Talavera', dis: 'Talavera', alt: 2820 },
  ];
  for (const c of casos) {
    const nac = diasAtras(c.dias);
    const madre = await db.collection('madres').add({ nombres: 'Madre Ficticia', apellidoPaterno: c.m, apellidoMaterno: 'Demo', dni: '', establecimientoId: EST, datosFicticios: true, ...sello });
    const padre = c.p ? await db.collection('padres').add({ nombres: 'Padre Ficticio', apellidoPaterno: c.p, apellidoMaterno: 'Demo', establecimientoId: EST, datosFicticios: true, ...sello }) : null;
    const fecha = fechaClave(nac);
    const cont = db.doc(`contadores/codigo-${fecha}`);
    const sec = await db.runTransaction(async (tx) => { const s = await tx.get(cont); const n = (s.exists ? s.get('ultimo') : 0) + 1; tx.set(cont, { ultimo: n }); return n; });
    const codigo = formatearCodigo(construirPrefijo(c.m, c.p), fecha, sec);
    const ref = db.collection('ninos').doc();
    await ref.set({
      estado: 'confirmado', codigo, codigoFecha: fecha, codigoSecuencia: sec, establecimientoId: EST, datosFicticios: true,
      qrToken: require('node:crypto').randomBytes(16).toString('hex'),
      identificacion: { nombres: c.nom, apellidoPaterno: c.p ?? c.m, apellidoMaterno: c.m, sexo: c.sexo },
      nacimiento: { fechaHora: Timestamp.fromDate(nac), lugar: 'establecimiento', establecimientoNacimiento: 'Hospital Sub Regional de Andahuaylas', tipoParto: 'vaginal' },
      antecedentes: { pesoNacerG: c.peso, edadGestacionalSem: c.eg, edadGestacionalDias: 0, longitudCm: 49, perimetroCefalicoCm: 34, apgar1: 8, apgar5: 9 },
      madreId: madre.id, padreId: padre?.id ?? null,
      residencia: { comunidad: c.com, distrito: c.dis, provincia: 'Andahuaylas', departamento: 'Apurímac', altitudM: c.alt, fuenteAltitud: 'Valor ficticio de demostración' },
      atencionInmediata: { procedimientos: {} }, hospitalizacion: { requiere: false }, alta: {},
      creadoPor: enf, creadoEn: FieldValue.serverTimestamp(), confirmadoPor: enf, confirmadoEn: FieldValue.serverTimestamp(), ...sello,
    });
    await db.doc(`codigos/${codigo}`).set({ ninoId: ref.id, vigente: true });
    const base = { ninoId: ref.id, establecimientoId: EST, registradoPor: enf, registradoEn: FieldValue.serverTimestamp(), datosFicticios: true, ...sello };
    // Controles ficticios (curva de ejemplo, NO son datos reales).
    for (let d = c.dias, i = 0; d > 0; d -= 30, i++) {
      const edadDias = c.dias - d;
      await ref.collection('controles').add({ ...base, fecha: Timestamp.fromDate(diasAtras(d)), pesoKg: +(c.peso / 1000 + edadDias * 0.022).toFixed(2),
        tipoMedida: 'longitud', medidaCm: +(49 + edadDias * 0.075).toFixed(1), perimetroCefalicoCm: +(34 + edadDias * 0.025).toFixed(1), observaciones: 'Dato ficticio de demostración' });
    }
    if (c.dias > 180) {
      await ref.collection('hemoglobinas').add({ ...base, fecha: Timestamp.fromDate(diasAtras(c.dias - 180)), valorObservado: 11.8, unidad: 'g/dL',
        tipoPrueba: 'Hemoglobinómetro (sangre capilar)', altitudResidenciaM: c.alt, fuenteAltitud: 'Valor ficticio', ajusteAltitud: null, valorAjustado: null,
        clasificacion: null, estadoValidacion: 'pendiente_normativa', visibleFamilia: true });
    }
    const prox = new Date(); prox.setDate(prox.getDate() + 3 + casos.indexOf(c) * 2);
    await ref.collection('citas').add({ ...base, fecha: Timestamp.fromDate(prox), tipo: 'Control CRED', estado: 'programada', ninoCodigo: codigo, ninoNombre: `${c.nom} ${c.p ?? c.m}`,
      historial: [{ estado: 'programada', fecha: Timestamp.now(), por: enf }] });
    if (c.peso < 2500 || c.eg < 37) {
      await ref.collection('alertas').add({ ...base, tipo: c.peso < 2500 ? 'bajo_peso_nacer' : 'prematuridad', titulo: c.peso < 2500 ? 'Bajo peso al nacer' : 'Nacimiento prematuro',
        detalle: `Peso ${c.peso} g, EG ${c.eg} semanas (datos ficticios).`, estado: 'nueva', origen: 'automatica', servicio: null, ninoCodigo: codigo,
        historial: [{ estado: 'nueva', fecha: Timestamp.now(), por: 'sistema' }] });
    }
    if (casos.indexOf(c) === 0) {
      await db.doc(`vinculaciones/${uids.familia}_${ref.id}`).set({ uid: uids.familia, email: 'familia@demo.cred', ninoId: ref.id, ninoCodigo: codigo,
        establecimientoId: EST, parentesco: 'Madre', verificacion: 'Demostración (sin documento real)', estado: 'verificada', verificadoPor: enf, verificadoEn: FieldValue.serverTimestamp() });
    }
    console.log('  niño ficticio', codigo);
  }
}

(async () => {
  await db.doc(`establecimientos/${EST}`).set({ nombre: 'Hospital Sub Regional de Andahuaylas', departamento: 'Apurímac', provincia: 'Andahuaylas',
    distrito: 'Andahuaylas', codigoRenipress: '', activo: true });
  const uids = await usuarios();
  console.log('Usuarios de prueba (contraseña:', CLAVE + '):');
  USUARIOS.forEach((u) => console.log(`  ${u.rol.padEnd(11)} ${u.email}`));
  if (process.argv.includes('--ejemplos')) await ejemplos(uids);
  console.log('Listo.');
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
