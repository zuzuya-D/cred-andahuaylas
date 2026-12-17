/**
 * Pruebas de las Security Rules de Firestore contra el emulador (plan gratuito: sin Cloud Functions).
 * Requiere emuladores activos:  npm run emuladores   y luego   npm run test:reglas
 * Usa IDs únicos por ejecución: no borra los datos de demostración.
 *
 * El rol se lee de usuarios/{uid}; los tokens de prueba NO llevan claims.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, it } from 'vitest';
import {
  assertFails, assertSucceeds, initializeTestEnvironment, RulesTestEnvironment,
} from '@firebase/rules-unit-testing';
import {
  addDoc, collection, deleteDoc, doc, getDoc, getDocs, query, runTransaction, serverTimestamp, setDoc,
  Timestamp, updateDoc, where, writeBatch, Firestore,
} from 'firebase/firestore';

const EST = 'est-prueba';
const OTRO = 'est-otro';
const run = Date.now().toString(36);
const id = (s: string) => `${s}-${run}`;

let env: RulesTestEnvironment;

const UIDS = {
  enf: id('enf'), enf2: id('enf2'), adm: id('adm'), sup: id('sup'), fam: id('fam'), fam2: id('fam2'),
  inactiva: id('inactiva'), pendiente: id('pendiente'),
};
const ctx = (uid: string, email = `${uid}@prueba.cred`) => env.authenticatedContext(uid, { email }).firestore();
const enfermera = () => ctx(UIDS.enf);
const enfermeraOtra = () => ctx(UIDS.enf2);
const admin = () => ctx(UIDS.adm);
const superadmin = () => ctx(UIDS.sup);
const familia = () => ctx(UIDS.fam);
const familiaSinVinculo = () => ctx(UIDS.fam2);
const inactiva = () => ctx(UIDS.inactiva);
const anonimo = () => env.unauthenticatedContext().firestore();

const NINO = id('nino');
const BORRADOR = id('borrador');
const PARA_CONFIRMAR = id('confirmar');
const NACIMIENTO = Timestamp.fromDate(new Date('2026-03-10T08:30:00-05:00')); // 20260310 en Lima
const FECHA = '20260310';
const sello = (uid: string) => ({ actualizadoPor: uid, actualizadoEn: serverTimestamp() });

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-cred-andahuaylas',
    firestore: { host: '127.0.0.1', port: 8080, rules: readFileSync(resolve(__dirname, '../../firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async (c) => {
    const db = c.firestore();
    const perfil = (rol: string | null, est: string | null, activo = true) => ({ nombre: 'Prueba', email: 'x@prueba.cred', rol, establecimientoId: est, activo });
    await setDoc(doc(db, 'establecimientos', EST), { nombre: 'Establecimiento de prueba', activo: true });
    await setDoc(doc(db, 'establecimientos', OTRO), { nombre: 'Otro establecimiento', activo: true });
    await setDoc(doc(db, 'usuarios', UIDS.enf), perfil('enfermera', EST));
    await setDoc(doc(db, 'usuarios', UIDS.enf2), perfil('enfermera', OTRO));
    await setDoc(doc(db, 'usuarios', UIDS.adm), perfil('admin_cred', EST));
    await setDoc(doc(db, 'usuarios', UIDS.sup), perfil('superadmin', null));
    await setDoc(doc(db, 'usuarios', UIDS.fam), perfil('familia', EST));
    await setDoc(doc(db, 'usuarios', UIDS.fam2), perfil('familia', EST));
    await setDoc(doc(db, 'usuarios', UIDS.inactiva), perfil('enfermera', EST, false));
    await setDoc(doc(db, 'usuarios', UIDS.pendiente), { ...perfil(null, null, false), estado: 'pendiente', origen: 'autorregistro' });

    await setDoc(doc(db, 'ninos', NINO), { estado: 'confirmado', codigo: 'X-Y-20260101-0001', codigoFecha: '20260101', codigoSecuencia: 1, establecimientoId: EST, creadoPor: UIDS.enf });
    await setDoc(doc(db, 'codigos', 'X-Y-20260101-0001'), { ninoId: NINO, vigente: true });
    await setDoc(doc(db, 'ninos', BORRADOR), { estado: 'borrador', establecimientoId: EST, creadoPor: UIDS.enf });
    await setDoc(doc(db, 'ninos', PARA_CONFIRMAR), {
      estado: 'borrador', establecimientoId: EST, creadoPor: UIDS.enf,
      identificacion: { sexo: 'F' }, nacimiento: { fechaHora: NACIMIENTO }, excepcionMadre: 'Madre no presente: caso de prueba ficticio',
    });
    await setDoc(doc(db, 'ninos', NINO, 'controles', 'c1'), { ninoId: NINO, establecimientoId: EST, registradoPor: UIDS.enf, pesoKg: 3 });
    await setDoc(doc(db, 'ninos', NINO, 'hemoglobinas', 'h-visible'), { ninoId: NINO, establecimientoId: EST, visibleFamilia: true });
    await setDoc(doc(db, 'ninos', NINO, 'hemoglobinas', 'h-oculta'), { ninoId: NINO, establecimientoId: EST, visibleFamilia: false });
    await setDoc(doc(db, 'ninos', NINO, 'alertas', 'a1'), { ninoId: NINO, establecimientoId: EST, estado: 'nueva', registradoPor: 'sistema' });
    await setDoc(doc(db, 'vinculaciones', `${UIDS.fam}_${NINO}`), { uid: UIDS.fam, ninoId: NINO, establecimientoId: EST, estado: 'verificada' });
  });
});

afterAll(async () => { await env?.cleanup(); });

const registro = (uid: string, extra: Record<string, unknown> = {}) => ({
  ninoId: NINO, establecimientoId: EST, registradoPor: uid, registradoEn: serverTimestamp(), ...sello(uid), ...extra,
});
const altaUsuario = (actor: string, rol: string | null, est: string | null) => ({
  nombre: 'Persona de Prueba', email: 'nueva@prueba.cred', rol, cargo: '', establecimientoId: est, activo: true,
  estado: 'activo', origen: 'app', creadoPor: actor, creadoEn: serverTimestamp(), ...sello(actor),
});

describe('Acceso general', () => {
  it('un usuario anónimo no lee niños', async () => {
    await assertFails(getDoc(doc(anonimo(), 'ninos', NINO)));
  });
  it('una cuenta desactivada o pendiente no accede a nada', async () => {
    await assertFails(getDoc(doc(inactiva(), 'ninos', NINO)));
    await assertFails(getDoc(doc(ctx(UIDS.pendiente), 'ninos', NINO)));
  });
  it('nadie escribe contadores ni códigos sueltos, ni edita o borra la auditoría', async () => {
    await assertFails(setDoc(doc(admin(), 'contadores', 'codigo-20260101'), { ultimo: 0 }));
    await assertFails(setDoc(doc(admin(), 'codigos', 'X'), { ninoId: NINO, vigente: true, creadoEn: serverTimestamp() }));
    const ref = await assertSucceeds(addDoc(collection(admin(), 'auditoria'), {
      accion: 'prueba', recurso: 'x', actor: UIDS.adm, establecimientoId: EST, origen: 'cliente', fecha: serverTimestamp(),
    }));
    await assertFails(updateDoc(doc(admin(), 'auditoria', ref.id), { accion: 'alterada' }));
    await assertFails(deleteDoc(doc(admin(), 'auditoria', ref.id)));
    await assertFails(addDoc(collection(admin(), 'auditoria'), {
      accion: 'suplantada', recurso: 'x', actor: 'otro', establecimientoId: EST, origen: 'cliente', fecha: serverTimestamp(),
    }));
    await assertFails(addDoc(collection(familia(), 'auditoria'), {
      accion: 'familia', recurso: 'x', actor: UIDS.fam, establecimientoId: EST, origen: 'cliente', fecha: serverTimestamp(),
    }));
  });
});

describe('Usuarios y roles', () => {
  it('nadie modifica sus propios privilegios', async () => {
    await assertFails(updateDoc(doc(enfermera(), 'usuarios', UIDS.enf), { rol: 'admin_cred', ...sello(UIDS.enf) }));
    await assertFails(updateDoc(doc(admin(), 'usuarios', UIDS.adm), { rol: 'superadmin', ...sello(UIDS.adm) }));
    await assertFails(updateDoc(doc(ctx(UIDS.pendiente), 'usuarios', UIDS.pendiente), { rol: 'superadmin', activo: true, ...sello(UIDS.pendiente) }));
  });
  it('una cuenta nueva solo se autorregistra como pendiente, sin rol', async () => {
    const u = id('nueva');
    const base = { nombre: 'Nueva', email: `${u}@prueba.cred`, rol: null, cargo: '', establecimientoId: null, activo: false,
      estado: 'pendiente', origen: 'autorregistro', creadoPor: u, creadoEn: serverTimestamp() };
    await assertFails(setDoc(doc(ctx(u), 'usuarios', u), { ...base, rol: 'superadmin' }));
    await assertFails(setDoc(doc(ctx(u), 'usuarios', u), { ...base, activo: true }));
    await assertSucceeds(setDoc(doc(ctx(u), 'usuarios', u), base));
  });
  it('el Administrador CRED crea enfermeras y familias de su establecimiento, nunca superadmin ni administradores', async () => {
    await assertSucceeds(setDoc(doc(admin(), 'usuarios', id('u1')), altaUsuario(UIDS.adm, 'enfermera', EST)));
    await assertSucceeds(setDoc(doc(admin(), 'usuarios', id('u2')), altaUsuario(UIDS.adm, 'familia', EST)));
    await assertFails(setDoc(doc(admin(), 'usuarios', id('u3')), altaUsuario(UIDS.adm, 'superadmin', null)));
    await assertFails(setDoc(doc(admin(), 'usuarios', id('u4')), altaUsuario(UIDS.adm, 'admin_cred', EST)));
    await assertFails(setDoc(doc(admin(), 'usuarios', id('u5')), altaUsuario(UIDS.adm, 'enfermera', OTRO)));
  });
  it('el Superadministrador crea superadmin y Administradores CRED; la enfermera no crea usuarios', async () => {
    await assertSucceeds(setDoc(doc(superadmin(), 'usuarios', id('s1')), altaUsuario(UIDS.sup, 'admin_cred', EST)));
    await assertSucceeds(setDoc(doc(superadmin(), 'usuarios', id('s2')), altaUsuario(UIDS.sup, 'superadmin', null)));
    await assertFails(setDoc(doc(superadmin(), 'usuarios', id('s3')), altaUsuario(UIDS.sup, 'admin_cred', 'no-existe')));
    await assertFails(setDoc(doc(enfermera(), 'usuarios', id('s4')), altaUsuario(UIDS.enf, 'enfermera', EST)));
  });
  it('solo el Superadministrador asigna rol a una cuenta pendiente', async () => {
    const cambios = (actor: string) => ({ rol: 'enfermera', establecimientoId: EST, activo: true, estado: 'activo', ...sello(actor) });
    await assertFails(updateDoc(doc(admin(), 'usuarios', UIDS.pendiente), cambios(UIDS.adm)));
    await assertSucceeds(updateDoc(doc(superadmin(), 'usuarios', UIDS.pendiente), cambios(UIDS.sup)));
  });
  it('el Administrador CRED desactiva personal de su establecimiento, no de otro', async () => {
    await assertSucceeds(updateDoc(doc(admin(), 'usuarios', UIDS.fam2), { activo: true, ...sello(UIDS.adm) }));
    await assertFails(updateDoc(doc(admin(), 'usuarios', UIDS.enf2), { activo: false, ...sello(UIDS.adm) }));
  });
});

describe('Personal de salud', () => {
  it('la enfermera lee niños de su establecimiento, no de otro', async () => {
    await assertSucceeds(getDoc(doc(enfermera(), 'ninos', NINO)));
    await assertFails(getDoc(doc(enfermeraOtra(), 'ninos', NINO)));
  });
  it('crea borradores sin código y no puede asignarse un código', async () => {
    const uid = UIDS.enf;
    const base = { estado: 'borrador', establecimientoId: EST, creadoPor: uid, ...sello(uid) };
    await assertSucceeds(setDoc(doc(enfermera(), 'ninos', id('nuevo')), base));
    await assertFails(setDoc(doc(enfermera(), 'ninos', id('nuevo2')), { ...base, codigo: 'FALSO-0001' }));
    await assertFails(setDoc(doc(enfermera(), 'ninos', id('nuevo3')), { ...base, estado: 'confirmado' }));
    await assertFails(setDoc(doc(enfermera(), 'ninos', id('nuevo4')), { ...base, establecimientoId: OTRO }));
  });
  it('no cambia el código ni el estado de un registro confirmado', async () => {
    const uid = UIDS.enf;
    await assertFails(updateDoc(doc(enfermera(), 'ninos', NINO), { codigo: 'OTRO', motivoCambio: 'prueba de cambio', ...sello(uid) }));
    await assertFails(updateDoc(doc(enfermera(), 'ninos', NINO), { estado: 'borrador', motivoCambio: 'prueba de cambio', ...sello(uid) }));
  });
  it('modificar un registro confirmado exige motivo', async () => {
    const uid = UIDS.enf;
    await assertFails(updateDoc(doc(enfermera(), 'ninos', NINO), { residencia: { comunidad: 'A' }, ...sello(uid) }));
    await assertSucceeds(updateDoc(doc(enfermera(), 'ninos', NINO), { residencia: { comunidad: 'A' }, motivoCambio: 'Corrección de comunidad', ...sello(uid) }));
  });
  it('no se puede suplantar la autoría', async () => {
    await assertFails(updateDoc(doc(enfermera(), 'ninos', BORRADOR), { actualizadoPor: 'otro-usuario', actualizadoEn: serverTimestamp() }));
  });
  it('solo se descartan borradores; un registro confirmado no se borra', async () => {
    await assertFails(deleteDoc(doc(enfermera(), 'ninos', NINO)));
    await assertSucceeds(deleteDoc(doc(enfermera(), 'ninos', BORRADOR)));
  });
  it('registra controles; corregirlos exige motivo; nunca se borran', async () => {
    const uid = UIDS.enf;
    const db = enfermera();
    await assertSucceeds(setDoc(doc(db, 'ninos', NINO, 'controles', id('c')), registro(uid, { pesoKg: 4 })));
    await assertFails(setDoc(doc(db, 'ninos', NINO, 'controles', id('c2')), registro('otro', { pesoKg: 4 })));
    await assertFails(updateDoc(doc(db, 'ninos', NINO, 'controles', 'c1'), { pesoKg: 5, ...sello(uid) }));
    await assertSucceeds(updateDoc(doc(db, 'ninos', NINO, 'controles', 'c1'), { pesoKg: 5, motivoCorreccion: 'Error de digitación', ...sello(uid) }));
    await assertFails(deleteDoc(doc(db, 'ninos', NINO, 'controles', 'c1')));
  });
  it('cerrar una alerta exige justificación', async () => {
    const uid = UIDS.enf;
    const db = enfermera();
    await assertFails(updateDoc(doc(db, 'ninos', NINO, 'alertas', 'a1'), { estado: 'cerrada', ...sello(uid) }));
    await assertSucceeds(updateDoc(doc(db, 'ninos', NINO, 'alertas', 'a1'), { estado: 'cerrada', justificacionCierre: 'Evaluado por pediatría, sin hallazgos.', ...sello(uid) }));
  });
  it('las consultas de grupo se limitan al establecimiento', async () => {
    const { collectionGroup } = await import('firebase/firestore');
    await assertSucceeds(getDocs(query(collectionGroup(enfermera(), 'controles'), where('establecimientoId', '==', EST))));
    await assertFails(getDocs(query(collectionGroup(enfermeraOtra(), 'controles'), where('establecimientoId', '==', EST))));
  });
});

describe('Código visible (confirmación sin Cloud Functions)', () => {
  /** Misma escritura que hace la app al confirmar. */
  const confirmar = (db: Firestore, codigo: string, secuencia: number, fecha = FECHA, ultimoContador = secuencia) => {
    const b = writeBatch(db);
    b.set(doc(db, 'contadores', `codigo-${fecha}`), { ultimo: ultimoContador, ninoId: PARA_CONFIRMAR, actualizadoEn: serverTimestamp() });
    b.set(doc(db, 'codigos', codigo), { ninoId: PARA_CONFIRMAR, vigente: true, creadoEn: serverTimestamp() });
    b.update(doc(db, 'ninos', PARA_CONFIRMAR), {
      estado: 'confirmado', codigo, codigoFecha: fecha, codigoSecuencia: secuencia,
      confirmadoPor: UIDS.enf, confirmadoEn: serverTimestamp(), qrToken: 'a'.repeat(32), ...sello(UIDS.enf),
    });
    return b.commit();
  };
  it('rechaza saltarse el correlativo, una fecha distinta a la de nacimiento o un formato inválido', async () => {
    await assertFails(confirmar(enfermera(), `SM-NR-${FECHA}-0005`, 5));
    await assertFails(confirmar(enfermera(), 'SM-NR-20260311-0001', 1, '20260311'));
    await assertFails(confirmar(enfermera(), `sm-nr-${FECHA}-0001`, 1));
    await assertFails(confirmar(enfermera(), `SM-NR-${FECHA}-0002`, 1));
  });
  it('otro establecimiento no puede confirmar', async () => {
    await assertFails(confirmar(enfermeraOtra(), `SM-NR-${FECHA}-0001`, 1));
  });
  it('acepta la confirmación correcta en una transacción y bloquea repetirla', async () => {
    const db = enfermera();
    await assertSucceeds(runTransaction(db, async (tx) => {
      const c = await tx.get(doc(db, 'contadores', `codigo-${FECHA}`));
      const sec = (c.exists() ? c.data()['ultimo'] : 0) + 1;
      const codigo = `SM-NR-${FECHA}-${String(sec).padStart(4, '0')}`;
      tx.set(doc(db, 'contadores', `codigo-${FECHA}`), { ultimo: sec, ninoId: PARA_CONFIRMAR, actualizadoEn: serverTimestamp() });
      tx.set(doc(db, 'codigos', codigo), { ninoId: PARA_CONFIRMAR, vigente: true, creadoEn: serverTimestamp() });
      tx.update(doc(db, 'ninos', PARA_CONFIRMAR), {
        estado: 'confirmado', codigo, codigoFecha: FECHA, codigoSecuencia: sec,
        confirmadoPor: UIDS.enf, confirmadoEn: serverTimestamp(), qrToken: 'b'.repeat(32), ...sello(UIDS.enf),
      });
      tx.set(doc(collection(db, 'ninos', PARA_CONFIRMAR, 'alertas')), {
        ninoId: PARA_CONFIRMAR, establecimientoId: EST, registradoPor: UIDS.enf, registradoEn: serverTimestamp(), ...sello(UIDS.enf),
        tipo: 'prueba', estado: 'nueva',
      });
    }));
    await assertFails(confirmar(enfermera(), `SM-NR-${FECHA}-0099`, 99));
  });
  it('solo el Administrador CRED cambia el código, con motivo y conservando fecha y correlativo', async () => {
    const cambio = (db: Firestore, actor: string, nuevo: string) => {
      const b = writeBatch(db);
      b.update(doc(db, 'codigos', 'X-Y-20260101-0001'), { vigente: false, reemplazadoPor: nuevo });
      b.set(doc(db, 'codigos', nuevo), { ninoId: NINO, vigente: true, creadoEn: serverTimestamp() });
      b.update(doc(db, 'ninos', NINO), { codigo: nuevo, codigosAnteriores: ['X-Y-20260101-0001'], motivoCambio: 'Corrección de apellido del padre', ...sello(actor) });
      return b.commit();
    };
    await assertFails(cambio(enfermera(), UIDS.enf, 'X-Z-20260101-0001'));
    await assertFails(cambio(admin(), UIDS.adm, 'X-Z-20260101-0002'));
    await assertSucceeds(cambio(admin(), UIDS.adm, 'X-Z-20260101-0001'));
  });
});

describe('Superadministrador técnico', () => {
  it('no tiene acceso clínico', async () => {
    await assertFails(getDoc(doc(superadmin(), 'ninos', NINO)));
    await assertFails(getDoc(doc(superadmin(), 'ninos', NINO, 'controles', 'c1')));
  });
  it('administra establecimientos', async () => {
    await assertSucceeds(setDoc(doc(superadmin(), 'establecimientos', id('est')), { nombre: 'Prueba', activo: true }));
    await assertFails(setDoc(doc(admin(), 'establecimientos', id('est2')), { nombre: 'Prueba', activo: true }));
  });
});

describe('Portal familiar', () => {
  it('la familia vinculada lee la libreta y controles', async () => {
    await assertSucceeds(getDoc(doc(familia(), 'ninos', NINO)));
    await assertSucceeds(getDoc(doc(familia(), 'ninos', NINO, 'controles', 'c1')));
  });
  it('solo ve hemoglobinas autorizadas y no ve alertas', async () => {
    await assertSucceeds(getDoc(doc(familia(), 'ninos', NINO, 'hemoglobinas', 'h-visible')));
    await assertFails(getDoc(doc(familia(), 'ninos', NINO, 'hemoglobinas', 'h-oculta')));
    await assertFails(getDoc(doc(familia(), 'ninos', NINO, 'alertas', 'a1')));
  });
  it('una familia sin vinculación no ve al niño', async () => {
    await assertFails(getDoc(doc(familiaSinVinculo(), 'ninos', NINO)));
  });
  it('la familia no escribe registros clínicos ni se vincula sola', async () => {
    await assertFails(setDoc(doc(familia(), 'ninos', NINO, 'controles', id('x')), registro(UIDS.fam)));
    await assertFails(setDoc(doc(familiaSinVinculo(), 'vinculaciones', `${UIDS.fam2}_${NINO}`), {
      uid: UIDS.fam2, ninoId: NINO, ninoCodigo: 'X', establecimientoId: EST, estado: 'verificada', parentesco: 'Madre',
      verificacion: 'DNI', verificadoPor: UIDS.fam2, verificadoEn: serverTimestamp(),
    }));
  });
  it('el personal vincula solo cuentas con rol familia; revocar es del Administrador CRED', async () => {
    const vinculo = (uid: string, codigo: string) => ({
      uid, email: 'f@prueba.cred', ninoId: NINO, ninoCodigo: codigo, establecimientoId: EST, parentesco: 'Madre',
      verificacion: 'DNI verificado (caso de prueba)', estado: 'verificada', verificadoPor: UIDS.enf, verificadoEn: serverTimestamp(),
    });
    // El código pudo cambiar en la prueba anterior: se lee el vigente.
    let actual = '';
    await env.withSecurityRulesDisabled(async (c) => {
      actual = (await getDoc(doc(c.firestore(), 'ninos', NINO))).data()?.['codigo'];
    });
    await assertFails(setDoc(doc(enfermera(), 'vinculaciones', `${UIDS.adm}_${NINO}`), vinculo(UIDS.adm, actual)));
    await assertSucceeds(setDoc(doc(enfermera(), 'vinculaciones', `${UIDS.fam2}_${NINO}`), vinculo(UIDS.fam2, actual)));
    const revocar = (actor: string) => ({ estado: 'revocada', revocadaPor: actor, revocadaEn: serverTimestamp(), motivoRevocacion: 'Solicitud de la familia (prueba)' });
    await assertFails(updateDoc(doc(enfermera(), 'vinculaciones', `${UIDS.fam2}_${NINO}`), revocar(UIDS.enf)));
    await assertSucceeds(updateDoc(doc(admin(), 'vinculaciones', `${UIDS.fam2}_${NINO}`), revocar(UIDS.adm)));
  });
});
