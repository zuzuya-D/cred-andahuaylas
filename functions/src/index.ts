/**
 * CRED ANDAHUAYLAS – Cloud Functions
 *
 * Toda operación que no debe hacer el cliente pasa por aquí:
 *   - Asignación del código visible (correlativo en transacción).
 *   - Creación de usuarios y asignación de roles (custom claims).
 *   - Vinculación familiar verificada.
 *   - Auditoría de cambios en registros clínicos.
 */
import { randomBytes } from 'node:crypto';
import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { FieldValue, getFirestore, Timestamp } from 'firebase-admin/firestore';
import { setGlobalOptions } from 'firebase-functions/v2';
import { CallableRequest, HttpsError, onCall } from 'firebase-functions/v2/https';
import { onDocumentWritten } from 'firebase-functions/v2/firestore';
import * as v1 from 'firebase-functions/v1';
import { alertasNacimiento } from './clinica';
import { construirPrefijo, fechaClave, formatearCodigo } from './codigo';

initializeApp();
const db = getFirestore();
const auth = getAuth();

export const REGION = 'southamerica-east1';
setGlobalOptions({ region: REGION, maxInstances: 10 });

const opcionesCallable = { enforceAppCheck: process.env.EXIGIR_APP_CHECK === 'true' };

type Rol = 'superadmin' | 'admin_cred' | 'enfermera' | 'familia';
const ROLES: Rol[] = ['superadmin', 'admin_cred', 'enfermera', 'familia'];

interface Sesion {
  uid: string;
  rol?: Rol;
  est?: string;
}

function sesion(req: CallableRequest): Sesion {
  if (!req.auth) throw new HttpsError('unauthenticated', 'Debe iniciar sesión.');
  return { uid: req.auth.uid, rol: req.auth.token['rol'] as Rol | undefined, est: req.auth.token['est'] as string | undefined };
}

function exigirRol(s: Sesion, permitidos: Rol[]): asserts s is Required<Pick<Sesion, 'rol'>> & Sesion {
  if (!s.rol || !permitidos.includes(s.rol)) {
    throw new HttpsError('permission-denied', 'No tiene permisos para esta operación.');
  }
}

function texto(valor: unknown, campo: string, min = 1, max = 500): string {
  if (typeof valor !== 'string' || valor.trim().length < min || valor.length > max) {
    throw new HttpsError('invalid-argument', `Campo inválido: ${campo}.`);
  }
  return valor.trim();
}

async function auditar(entrada: {
  accion: string;
  actor: string;
  establecimientoId?: string | null;
  recurso: string;
  detalle?: Record<string, unknown>;
}) {
  await db.collection('auditoria').add({
    ...entrada,
    establecimientoId: entrada.establecimientoId ?? null,
    origen: 'servidor',
    fecha: FieldValue.serverTimestamp(),
  });
}

// ===================================================================
// 1. Confirmar registro de recién nacido y asignar código único
// ===================================================================
export const confirmarRegistro = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['admin_cred', 'enfermera']);
  const ninoId = texto(req.data?.ninoId, 'ninoId', 10, 64);
  const ninoRef = db.collection('ninos').doc(ninoId);

  const resultado = await db.runTransaction(async (tx) => {
    // --- Lecturas ---
    const ninoSnap = await tx.get(ninoRef);
    if (!ninoSnap.exists) throw new HttpsError('not-found', 'Registro no encontrado.');
    const nino = ninoSnap.data()!;
    if (nino['establecimientoId'] !== s.est) throw new HttpsError('permission-denied', 'El registro pertenece a otro establecimiento.');
    if (nino['estado'] !== 'borrador') throw new HttpsError('failed-precondition', 'El registro ya fue confirmado.');

    const errores: string[] = [];
    const ident = nino['identificacion'] ?? {};
    const nac = nino['nacimiento'] ?? {};
    if (!['F', 'M'].includes(ident['sexo'])) errores.push('Sexo');
    if (!(nac['fechaHora'] instanceof Timestamp)) errores.push('Fecha y hora de nacimiento');
    if (!nino['madreId'] && !(typeof nino['excepcionMadre'] === 'string' && nino['excepcionMadre'].trim().length >= 10)) {
      errores.push('Madre (o justificación de la excepción)');
    }
    if (errores.length) {
      throw new HttpsError('failed-precondition', `Faltan datos obligatorios: ${errores.join(', ')}.`);
    }

    const madreSnap = nino['madreId'] ? await tx.get(db.collection('madres').doc(nino['madreId'])) : null;
    const padreSnap = nino['padreId'] ? await tx.get(db.collection('padres').doc(nino['padreId'])) : null;
    const fecha = fechaClave((nac['fechaHora'] as Timestamp).toDate());
    const contadorRef = db.collection('contadores').doc(`codigo-${fecha}`);
    const contadorSnap = await tx.get(contadorRef);

    const secuencia = ((contadorSnap.exists ? contadorSnap.get('ultimo') : 0) as number) + 1;
    const prefijo = construirPrefijo(madreSnap?.get('apellidoPaterno'), padreSnap?.get('apellidoPaterno'));
    const codigo = formatearCodigo(prefijo, fecha, secuencia);
    const codigoRef = db.collection('codigos').doc(codigo);
    const codigoSnap = await tx.get(codigoRef);
    if (codigoSnap.exists) throw new HttpsError('aborted', 'Conflicto de código, intente nuevamente.');

    // --- Escrituras ---
    tx.set(contadorRef, { ultimo: secuencia, actualizadoEn: FieldValue.serverTimestamp() }, { merge: true });
    tx.create(codigoRef, { ninoId, vigente: true, creadoEn: FieldValue.serverTimestamp() });
    tx.update(ninoRef, {
      codigo,
      codigoFecha: fecha,
      codigoSecuencia: secuencia,
      estado: 'confirmado',
      confirmadoPor: s.uid,
      confirmadoEn: FieldValue.serverTimestamp(),
      qrToken: randomBytes(16).toString('hex'),
      actualizadoPor: s.uid,
      actualizadoEn: FieldValue.serverTimestamp(),
    });

    const ante = nino['antecedentes'] ?? {};
    for (const a of alertasNacimiento(ante['pesoNacerG'], ante['edadGestacionalSem'])) {
      tx.create(ninoRef.collection('alertas').doc(), {
        ...a,
        ninoId,
        ninoCodigo: codigo,
        establecimientoId: s.est,
        estado: 'nueva',
        origen: 'automatica',
        servicio: null,
        historial: [{ estado: 'nueva', fecha: Timestamp.now(), por: 'sistema', nota: 'Generada al confirmar el registro.' }],
        registradoPor: 'sistema',
        registradoEn: FieldValue.serverTimestamp(),
        actualizadoPor: 'sistema',
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }
    const alta = nino['alta'] ?? {};
    if (alta['primerControl'] instanceof Timestamp) {
      const nombre = [ident['nombres'], ident['apellidoPaterno'], ident['apellidoMaterno']].filter(Boolean).join(' ');
      tx.create(ninoRef.collection('citas').doc(), {
        ninoId,
        ninoCodigo: codigo,
        ninoNombre: nombre || 'Recién nacido',
        establecimientoId: s.est,
        fecha: alta['primerControl'],
        tipo: 'Control CRED',
        estado: 'programada',
        nota: 'Primer control programado al alta.',
        historial: [{ estado: 'programada', fecha: Timestamp.now(), por: s.uid }],
        registradoPor: s.uid,
        registradoEn: FieldValue.serverTimestamp(),
        actualizadoPor: s.uid,
        actualizadoEn: FieldValue.serverTimestamp(),
      });
    }
    return { codigo };
  });

  await auditar({ accion: 'confirmar_registro', actor: s.uid, establecimientoId: s.est, recurso: `ninos/${ninoId}`, detalle: { codigo: resultado.codigo } });
  return resultado;
});

// ===================================================================
// 2. Actualizar código visible tras corrección de apellidos (autorizado)
// ===================================================================
export const actualizarCodigo = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['admin_cred']);
  const ninoId = texto(req.data?.ninoId, 'ninoId', 10, 64);
  const motivo = texto(req.data?.motivo, 'motivo', 10);
  const ninoRef = db.collection('ninos').doc(ninoId);

  const r = await db.runTransaction(async (tx) => {
    const ninoSnap = await tx.get(ninoRef);
    const nino = ninoSnap.data();
    if (!nino || nino['establecimientoId'] !== s.est) throw new HttpsError('not-found', 'Registro no encontrado.');
    if (nino['estado'] !== 'confirmado') throw new HttpsError('failed-precondition', 'El registro no está confirmado.');
    const madre = nino['madreId'] ? await tx.get(db.collection('madres').doc(nino['madreId'])) : null;
    const padre = nino['padreId'] ? await tx.get(db.collection('padres').doc(nino['padreId'])) : null;
    const nuevo = formatearCodigo(
      construirPrefijo(madre?.get('apellidoPaterno'), padre?.get('apellidoPaterno')),
      nino['codigoFecha'],
      nino['codigoSecuencia'],
    );
    if (nuevo === nino['codigo']) return { codigo: nuevo, anterior: nuevo, cambiado: false };
    const nuevoRef = db.collection('codigos').doc(nuevo);
    if ((await tx.get(nuevoRef)).exists) throw new HttpsError('already-exists', 'El código ya existe.');
    tx.update(db.collection('codigos').doc(nino['codigo']), { vigente: false, reemplazadoPor: nuevo });
    tx.create(nuevoRef, { ninoId, vigente: true, creadoEn: FieldValue.serverTimestamp() });
    tx.update(ninoRef, {
      codigo: nuevo,
      codigosAnteriores: FieldValue.arrayUnion(nino['codigo']),
      actualizadoPor: s.uid,
      actualizadoEn: FieldValue.serverTimestamp(),
      motivoCambio: motivo,
    });
    return { codigo: nuevo, anterior: nino['codigo'] as string, cambiado: true };
  });

  if (r.cambiado) {
    await auditar({ accion: 'actualizar_codigo', actor: s.uid, establecimientoId: s.est, recurso: `ninos/${ninoId}`, detalle: { anterior: r.anterior, nuevo: r.codigo, motivo } });
  }
  return r;
});

// ===================================================================
// 3. Usuarios y roles
// ===================================================================
/** Qué roles puede crear o administrar cada rol. */
const ROLES_ADMINISTRABLES: Record<Rol, Rol[]> = {
  superadmin: ['superadmin', 'admin_cred'],
  admin_cred: ['enfermera', 'familia'],
  enfermera: [],
  familia: [],
};

export const crearUsuario = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['superadmin', 'admin_cred']);
  const email = texto(req.data?.email, 'correo', 5, 120).toLowerCase();
  const nombre = texto(req.data?.nombre, 'nombre', 3, 120);
  const password = texto(req.data?.password, 'contraseña', 10, 128);
  const rol = req.data?.rol as Rol;
  if (!ROLES.includes(rol) || !ROLES_ADMINISTRABLES[s.rol].includes(rol)) {
    throw new HttpsError('permission-denied', 'No puede crear usuarios con ese rol.');
  }
  let est: string | null;
  if (s.rol === 'superadmin') {
    est = rol === 'superadmin' ? null : texto(req.data?.establecimientoId, 'establecimiento', 2, 64);
    if (est && !(await db.collection('establecimientos').doc(est).get()).exists) {
      throw new HttpsError('not-found', 'El establecimiento no existe.');
    }
  } else {
    est = s.est ?? null;
  }
  const cargo = typeof req.data?.cargo === 'string' ? req.data.cargo.trim().slice(0, 120) : '';

  let usuario;
  try {
    usuario = await auth.createUser({ email, password, displayName: nombre, disabled: false });
  } catch (e: unknown) {
    const code = (e as { code?: string }).code;
    if (code === 'auth/email-already-exists') throw new HttpsError('already-exists', 'Ya existe un usuario con ese correo.');
    throw new HttpsError('internal', 'No se pudo crear el usuario.');
  }
  await auth.setCustomUserClaims(usuario.uid, est ? { rol, est } : { rol });
  await db.collection('usuarios').doc(usuario.uid).set({
    nombre,
    email,
    rol,
    cargo,
    establecimientoId: est,
    activo: true,
    creadoPor: s.uid,
    creadoEn: FieldValue.serverTimestamp(),
  });
  await auditar({ accion: 'crear_usuario', actor: s.uid, establecimientoId: est, recurso: `usuarios/${usuario.uid}`, detalle: { rol } });
  return { uid: usuario.uid };
});

export const actualizarUsuario = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['superadmin', 'admin_cred']);
  const uid = texto(req.data?.uid, 'uid', 5, 128);
  if (uid === s.uid) throw new HttpsError('permission-denied', 'No puede modificar sus propios privilegios.');

  const ref = db.collection('usuarios').doc(uid);
  const actual = (await ref.get()).data();
  if (!actual) throw new HttpsError('not-found', 'Usuario no encontrado.');

  // Cuenta creada fuera de la app (p. ej., consola de Firebase): "pendiente de rol".
  if (actual['rol'] == null) return activarPendiente(s, uid, actual, req.data ?? {});

  const permitidos = ROLES_ADMINISTRABLES[s.rol];
  if (!permitidos.includes(actual['rol'])) throw new HttpsError('permission-denied', 'No puede administrar este usuario.');
  if (s.rol === 'admin_cred' && actual['establecimientoId'] !== s.est) {
    throw new HttpsError('permission-denied', 'El usuario pertenece a otro establecimiento.');
  }

  const cambios: Record<string, unknown> = {};
  if (typeof req.data?.activo === 'boolean') {
    cambios['activo'] = req.data.activo;
    await auth.updateUser(uid, { disabled: !req.data.activo });
  }
  if (req.data?.rol !== undefined) {
    const rol = req.data.rol as Rol;
    if (!permitidos.includes(rol)) throw new HttpsError('permission-denied', 'No puede asignar ese rol.');
    cambios['rol'] = rol;
    await auth.setCustomUserClaims(uid, actual['establecimientoId'] ? { rol, est: actual['establecimientoId'] } : { rol });
  }
  if (!Object.keys(cambios).length) return { ok: true };
  await auth.revokeRefreshTokens(uid);
  await ref.update({ ...cambios, actualizadoPor: s.uid, actualizadoEn: FieldValue.serverTimestamp() });
  await auditar({ accion: 'actualizar_usuario', actor: s.uid, establecimientoId: actual['establecimientoId'], recurso: `usuarios/${uid}`, detalle: cambios });
  return { ok: true };
});

/** Roles que el Superadministrador puede asignar a una cuenta pendiente. */
const ROLES_PARA_PENDIENTES: Rol[] = ['superadmin', 'admin_cred', 'enfermera'];

async function activarPendiente(s: Sesion, uid: string, actual: Record<string, unknown>, datos: Record<string, unknown>) {
  if (s.rol !== 'superadmin') throw new HttpsError('permission-denied', 'Solo el Superadministrador asigna el rol a cuentas pendientes.');
  const rol = datos['rol'] as Rol;
  if (!ROLES_PARA_PENDIENTES.includes(rol)) throw new HttpsError('invalid-argument', 'Seleccione un rol válido.');
  const est = rol === 'superadmin' ? null : texto(datos['establecimientoId'], 'establecimiento', 2, 64);
  if (est && !(await db.collection('establecimientos').doc(est).get()).exists) {
    throw new HttpsError('not-found', 'El establecimiento no existe.');
  }
  const nombre = typeof datos['nombre'] === 'string' && datos['nombre'].trim().length >= 3 ? datos['nombre'].trim() : actual['nombre'];
  const cargo = typeof datos['cargo'] === 'string' ? datos['cargo'].trim().slice(0, 80) : (actual['cargo'] ?? '');

  await auth.setCustomUserClaims(uid, est ? { rol, est } : { rol });
  await auth.updateUser(uid, { disabled: false });
  await auth.revokeRefreshTokens(uid);
  await db.collection('usuarios').doc(uid).update({
    rol, establecimientoId: est, nombre, cargo, activo: true, estado: 'activo',
    actualizadoPor: s.uid, actualizadoEn: FieldValue.serverTimestamp(),
  });
  await auditar({ accion: 'asignar_rol_pendiente', actor: s.uid, establecimientoId: est, recurso: `usuarios/${uid}`, detalle: { rol } });
  return { ok: true };
}

/**
 * Toda cuenta nueva de Authentication (también las creadas en la consola de Firebase)
 * aparece en la colección "usuarios" como PENDIENTE DE ROL y desactivada.
 * Si la creó la app (crearUsuario), su perfil ya existe y no se toca.
 */
export const registrarUsuarioNuevo = v1.region(REGION).auth.user().onCreate(async (usuario) => {
  const ref = db.collection('usuarios').doc(usuario.uid);
  try {
    await ref.create({
      nombre: usuario.displayName || usuario.email || 'Sin nombre', email: usuario.email ?? '',
      rol: null, cargo: '', establecimientoId: null, activo: false, estado: 'pendiente',
      origen: 'authentication', creadoPor: 'sistema', creadoEn: FieldValue.serverTimestamp(),
    });
  } catch (e) {
    if ((e as { code?: number }).code === 6) return; // ALREADY_EXISTS: creado por crearUsuario
    throw e;
  }
  await auditar({ accion: 'usuario_pendiente_de_rol', actor: 'sistema', establecimientoId: null, recurso: `usuarios/${usuario.uid}`, detalle: { email: usuario.email ?? '' } });
});

// ===================================================================
// 4. Vinculación familiar verificada
// ===================================================================
export const vincularFamiliar = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['admin_cred', 'enfermera']);
  const ninoId = texto(req.data?.ninoId, 'ninoId', 10, 64);
  const email = texto(req.data?.email, 'correo', 5, 120).toLowerCase();
  const parentesco = texto(req.data?.parentesco, 'parentesco', 3, 40);
  const verificacion = texto(req.data?.verificacion, 'documento verificado', 5, 200);

  const nino = (await db.collection('ninos').doc(ninoId).get()).data();
  if (!nino || nino['establecimientoId'] !== s.est) throw new HttpsError('not-found', 'Registro no encontrado.');
  if (nino['estado'] !== 'confirmado') throw new HttpsError('failed-precondition', 'Primero confirme el registro del niño.');

  let usuario;
  try {
    usuario = await auth.getUserByEmail(email);
  } catch {
    throw new HttpsError('not-found', 'No existe una cuenta familiar con ese correo. Pida al Administrador CRED que la cree.');
  }
  if (usuario.customClaims?.['rol'] !== 'familia') {
    throw new HttpsError('failed-precondition', 'La cuenta indicada no tiene rol de madre/padre.');
  }
  const id = `${usuario.uid}_${ninoId}`;
  await db.collection('vinculaciones').doc(id).set({
    uid: usuario.uid,
    email,
    ninoId,
    ninoCodigo: nino['codigo'],
    establecimientoId: s.est,
    parentesco,
    verificacion,
    estado: 'verificada',
    verificadoPor: s.uid,
    verificadoEn: FieldValue.serverTimestamp(),
  });
  await auditar({ accion: 'vincular_familiar', actor: s.uid, establecimientoId: s.est, recurso: `vinculaciones/${id}`, detalle: { parentesco } });
  return { id };
});

export const revocarVinculacion = onCall(opcionesCallable, async (req) => {
  const s = sesion(req);
  exigirRol(s, ['admin_cred']);
  const id = texto(req.data?.id, 'id', 10, 200);
  const motivo = texto(req.data?.motivo, 'motivo', 10);
  const ref = db.collection('vinculaciones').doc(id);
  const v = (await ref.get()).data();
  if (!v || v['establecimientoId'] !== s.est) throw new HttpsError('not-found', 'Vinculación no encontrada.');
  await ref.update({ estado: 'revocada', revocadaPor: s.uid, revocadaEn: FieldValue.serverTimestamp(), motivoRevocacion: motivo });
  await auditar({ accion: 'revocar_vinculacion', actor: s.uid, establecimientoId: s.est, recurso: `vinculaciones/${id}`, detalle: { motivo } });
  return { ok: true };
});

// ===================================================================
// 5. Auditoría automática de registros clínicos
//    Guarda quién, cuándo, qué campos y el motivo; no copia valores clínicos.
// ===================================================================
function camposCambiados(antes?: Record<string, unknown>, despues?: Record<string, unknown>): string[] {
  const ignorar = new Set(['actualizadoEn', 'actualizadoPor']);
  const claves = new Set([...Object.keys(antes ?? {}), ...Object.keys(despues ?? {})]);
  return [...claves].filter((k) => !ignorar.has(k) && JSON.stringify(antes?.[k]) !== JSON.stringify(despues?.[k]));
}

async function auditarEscritura(ruta: string, antes?: Record<string, unknown>, despues?: Record<string, unknown>) {
  const accion = !antes ? 'crear' : !despues ? 'eliminar' : 'actualizar';
  const datos = despues ?? antes ?? {};
  await db.collection('auditoria').add({
    accion,
    recurso: ruta,
    actor: (despues?.['actualizadoPor'] as string) ?? 'desconocido',
    establecimientoId: (datos['establecimientoId'] as string) ?? null,
    campos: camposCambiados(antes, despues).slice(0, 60),
    motivo: (despues?.['motivoCorreccion'] as string) ?? (despues?.['motivoCambio'] as string) ?? null,
    origen: 'trigger',
    fecha: FieldValue.serverTimestamp(),
  });
}

export const auditarNino = onDocumentWritten('ninos/{ninoId}', (ev) =>
  auditarEscritura(`ninos/${ev.params.ninoId}`, ev.data?.before.data(), ev.data?.after.data()),
);

export const auditarRegistroClinico = onDocumentWritten('ninos/{ninoId}/{sub}/{docId}', (ev) =>
  auditarEscritura(`ninos/${ev.params.ninoId}/${ev.params.sub}/${ev.params.docId}`, ev.data?.before.data(), ev.data?.after.data()),
);

export const auditarMadre = onDocumentWritten('madres/{id}', (ev) =>
  auditarEscritura(`madres/${ev.params.id}`, ev.data?.before.data(), ev.data?.after.data()),
);

export const auditarPadre = onDocumentWritten('padres/{id}', (ev) =>
  auditarEscritura(`padres/${ev.params.id}`, ev.data?.before.data(), ev.data?.after.data()),
);
