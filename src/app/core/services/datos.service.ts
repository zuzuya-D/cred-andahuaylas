import { Injectable, inject } from '@angular/core';
import {
  arrayUnion, collection, collectionGroup, doc, getDoc, getDocs, limit, orderBy, query, runTransaction,
  serverTimestamp, setDoc, Timestamp, Transaction, updateDoc, where, writeBatch, DocumentData, QueryConstraint, WriteBatch,
} from 'firebase/firestore';
import { AuthService } from './auth.service';
import { PROCEDIMIENTOS_ATENCION_INMEDIATA } from '../constants/catalogos';
import { crearCuentaAuth, db } from '../config/firebase';
import { alertasNacimiento } from '../utils/alertas-nacimiento';
import { construirPrefijo, fechaClave, formatearCodigo } from '../utils/codigo';
import {
  Alerta, Cita, Establecimiento, Nino, Persona, Recomendacion, RegistroGenerico, Rol, Usuario, Vinculacion,
} from '../models/models';

export type SubColeccion =
  | 'controles' | 'hemoglobinas' | 'vacunas' | 'desarrollo' | 'alimentacion'
  | 'suplementacion' | 'evoluciones' | 'citas' | 'alertas';

function conId<T>(d: { id: string; data(): DocumentData | undefined }): T {
  return { id: d.id, ...(d.data() ?? {}) } as T;
}

/** Error con un mensaje ya pensado para el usuario. */
export class ErrorUsuario extends Error {}

/** Traduce errores de Firestore/Authentication a mensajes comprensibles. */
export function mensajeError(e: unknown): string {
  if (e instanceof ErrorUsuario) return e.message;
  const err = e as { code?: string; message?: string };
  const code = err.code ?? '';
  if (code === 'permission-denied') return 'No tiene permisos para esta operación, o los datos no cumplen las reglas de seguridad.';
  if (code === 'unavailable') return 'Sin conexión con el servidor. Los cambios no se guardaron.';
  if (code === 'aborted') return 'Otro usuario guardó al mismo tiempo. Inténtelo nuevamente.';
  if (code === 'auth/email-already-in-use')
    return 'Ya existe una cuenta con ese correo. Si se creó en la consola de Firebase, pida a la persona que ingrese una vez: aparecerá como «pendiente de rol».';
  if (code === 'auth/weak-password') return 'La contraseña es demasiado débil.';
  if (code === 'auth/invalid-email') return 'El correo no es válido.';
  if (code === 'auth/operation-not-allowed') return 'El registro con correo y contraseña no está habilitado en Firebase Authentication.';
  return 'Ocurrió un error inesperado. Inténtelo nuevamente.';
}

/** Genera el token del QR (32 caracteres hexadecimales) en el navegador. */
function tokenQr(): string {
  return Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** Rol que cada rol puede crear o administrar (las reglas de Firestore lo vuelven a verificar). */
const ROLES_ADMINISTRABLES: Record<Rol, Rol[]> = {
  superadmin: ['superadmin', 'admin_cred'],
  admin_cred: ['enfermera', 'familia'],
  enfermera: [],
  familia: [],
};

@Injectable({ providedIn: 'root' })
export class DatosService {
  private auth = inject(AuthService);

  private get uid(): string { return this.auth.perfil()!.uid; }
  private get est(): string { return this.auth.perfil()!.establecimientoId!; }
  private sello() { return { actualizadoPor: this.uid, actualizadoEn: serverTimestamp() }; }

  /** Agrega una entrada de auditoría en la misma escritura atómica (batch o transacción). */
  private auditar(w: WriteBatch | Transaction, accion: string, recurso: string,
    extra: { establecimientoId?: string | null; campos?: string[]; motivo?: string | null; detalle?: Record<string, unknown> } = {}) {
    const ref = doc(collection(db, 'auditoria'));
    const datos = {
      accion, recurso, actor: this.uid,
      establecimientoId: extra.establecimientoId === undefined ? (this.auth.perfil()?.establecimientoId ?? null) : extra.establecimientoId,
      campos: (extra.campos ?? []).slice(0, 60), motivo: extra.motivo ?? null, detalle: extra.detalle ?? {},
      origen: 'cliente', fecha: serverTimestamp(),
    };
    if (w instanceof WriteBatch) w.set(ref, datos); else w.set(ref, datos);
  }

  // ---------------- Niños ----------------
  async crearBorrador(datos: Partial<Nino>): Promise<string> {
    const procedimientos = Object.fromEntries(PROCEDIMIENTOS_ATENCION_INMEDIATA.items.map((p) => [p.clave, 'pendiente']));
    const ref = doc(collection(db, 'ninos'));
    const b = writeBatch(db);
    b.set(ref, {
      identificacion: {}, nacimiento: {}, antecedentes: {}, residencia: {},
      atencionInmediata: { procedimientos }, hospitalizacion: {}, alta: {},
      ...datos,
      estado: 'borrador',
      establecimientoId: this.est,
      creadoPor: this.uid,
      creadoEn: serverTimestamp(),
      ...this.sello(),
    });
    this.auditar(b, 'crear', `ninos/${ref.id}`);
    await b.commit();
    return ref.id;
  }

  async guardarNino(id: string, cambios: Partial<Nino>, motivoCambio?: string): Promise<void> {
    const { id: _id, estado, codigo, establecimientoId, creadoPor, creadoEn, confirmadoEn, qrToken, ...resto } = cambios as Nino;
    const b = writeBatch(db);
    b.update(doc(db, 'ninos', id), { ...resto, ...(motivoCambio ? { motivoCambio } : {}), ...this.sello() });
    this.auditar(b, 'actualizar', `ninos/${id}`, { campos: Object.keys(resto), motivo: motivoCambio ?? null });
    await b.commit();
  }

  async descartarBorrador(id: string): Promise<void> {
    const b = writeBatch(db);
    b.delete(doc(db, 'ninos', id));
    this.auditar(b, 'descartar_borrador', `ninos/${id}`);
    await b.commit();
  }

  async obtenerNino(id: string): Promise<Nino | null> {
    const s = await getDoc(doc(db, 'ninos', id));
    return s.exists() ? conId<Nino>(s) : null;
  }

  async listarNinos(max = 500): Promise<Nino[]> {
    const q = query(collection(db, 'ninos'), where('establecimientoId', '==', this.est), orderBy('actualizadoEn', 'desc'), limit(max));
    return (await getDocs(q)).docs.map((d) => conId<Nino>(d));
  }

  /**
   * Confirma el registro y asigna el código visible en UNA transacción:
   * contador del día (+1), índice de códigos, niño, alertas de nacimiento, primera cita y auditoría.
   * Las reglas de Firestore verifican el correlativo, la fecha y el formato.
   */
  async confirmarRegistro(ninoId: string): Promise<string> {
    const ninoRef = doc(db, 'ninos', ninoId);
    return runTransaction(db, async (tx) => {
      const ns = await tx.get(ninoRef);
      if (!ns.exists()) throw new ErrorUsuario('Registro no encontrado.');
      const nino = ns.data();
      if (nino['estado'] !== 'borrador') throw new ErrorUsuario('El registro ya fue confirmado.');
      const ident = nino['identificacion'] ?? {};
      const nac = nino['nacimiento'] ?? {};
      const errores: string[] = [];
      if (!['F', 'M'].includes(ident['sexo'])) errores.push('Sexo');
      if (!(nac['fechaHora'] instanceof Timestamp)) errores.push('Fecha y hora de nacimiento');
      if (!nino['madreId'] && !(typeof nino['excepcionMadre'] === 'string' && nino['excepcionMadre'].trim().length >= 10)) {
        errores.push('Madre (o justificación de la excepción)');
      }
      if (errores.length) throw new ErrorUsuario(`Faltan datos obligatorios: ${errores.join(', ')}.`);

      const madre = nino['madreId'] ? await tx.get(doc(db, 'madres', nino['madreId'])) : null;
      const padre = nino['padreId'] ? await tx.get(doc(db, 'padres', nino['padreId'])) : null;
      const fecha = fechaClave((nac['fechaHora'] as Timestamp).toDate());
      const contRef = doc(db, 'contadores', `codigo-${fecha}`);
      const cont = await tx.get(contRef);
      const secuencia = ((cont.exists() ? cont.data()['ultimo'] : 0) as number) + 1;
      const codigo = formatearCodigo(construirPrefijo(madre?.get('apellidoPaterno'), padre?.get('apellidoPaterno')), fecha, secuencia);

      tx.set(contRef, { ultimo: secuencia, ninoId, actualizadoEn: serverTimestamp() });
      tx.set(doc(db, 'codigos', codigo), { ninoId, vigente: true, creadoEn: serverTimestamp() });
      tx.update(ninoRef, {
        estado: 'confirmado', codigo, codigoFecha: fecha, codigoSecuencia: secuencia,
        confirmadoPor: this.uid, confirmadoEn: serverTimestamp(), qrToken: tokenQr(), ...this.sello(),
      });

      const base = { ninoId, ninoCodigo: codigo, establecimientoId: this.est, registradoPor: this.uid, registradoEn: serverTimestamp(), ...this.sello() };
      const ante = nino['antecedentes'] ?? {};
      for (const a of alertasNacimiento(ante['pesoNacerG'], ante['edadGestacionalSem'])) {
        tx.set(doc(collection(db, 'ninos', ninoId, 'alertas')), {
          ...a, ...base, estado: 'nueva', origen: 'automatica', servicio: null,
          historial: [{ estado: 'nueva', fecha: Timestamp.now(), por: this.uid, nota: 'Generada al confirmar el registro.' }],
        });
      }
      const alta = nino['alta'] ?? {};
      if (alta['primerControl'] instanceof Timestamp) {
        const nombre = [ident['nombres'], ident['apellidoPaterno'], ident['apellidoMaterno']].filter(Boolean).join(' ');
        tx.set(doc(collection(db, 'ninos', ninoId, 'citas')), {
          ...base, ninoNombre: nombre || 'Recién nacido', fecha: alta['primerControl'], tipo: 'Control CRED',
          estado: 'programada', nota: 'Primer control programado al alta.',
          historial: [{ estado: 'programada', fecha: Timestamp.now(), por: this.uid }],
        });
      }
      this.auditar(tx, 'confirmar_registro', `ninos/${ninoId}`, { detalle: { codigo } });
      return codigo;
    });
  }

  /** Recalcula el código tras corregir apellidos (solo Administrador CRED). Fecha y correlativo no cambian. */
  async actualizarCodigo(ninoId: string, motivo: string): Promise<{ codigo: string; cambiado: boolean }> {
    const ninoRef = doc(db, 'ninos', ninoId);
    return runTransaction(db, async (tx) => {
      const ns = await tx.get(ninoRef);
      const nino = ns.data();
      if (!nino) throw new ErrorUsuario('Registro no encontrado.');
      if (nino['estado'] !== 'confirmado') throw new ErrorUsuario('El registro no está confirmado.');
      const madre = nino['madreId'] ? await tx.get(doc(db, 'madres', nino['madreId'])) : null;
      const padre = nino['padreId'] ? await tx.get(doc(db, 'padres', nino['padreId'])) : null;
      const nuevo = formatearCodigo(construirPrefijo(madre?.get('apellidoPaterno'), padre?.get('apellidoPaterno')),
        nino['codigoFecha'], nino['codigoSecuencia']);
      if (nuevo === nino['codigo']) return { codigo: nuevo, cambiado: false };
      tx.update(doc(db, 'codigos', nino['codigo']), { vigente: false, reemplazadoPor: nuevo });
      tx.set(doc(db, 'codigos', nuevo), { ninoId, vigente: true, creadoEn: serverTimestamp() });
      tx.update(ninoRef, { codigo: nuevo, codigosAnteriores: arrayUnion(nino['codigo']), motivoCambio: motivo, ...this.sello() });
      this.auditar(tx, 'actualizar_codigo', `ninos/${ninoId}`, { motivo, detalle: { anterior: nino['codigo'], nuevo } });
      return { codigo: nuevo, cambiado: true };
    });
  }

  // ---------------- Madres / padres ----------------
  async buscarPersonaPorDni(tipo: 'madres' | 'padres', dni: string): Promise<Persona | null> {
    const q = query(collection(db, tipo), where('establecimientoId', '==', this.est), where('dni', '==', dni.trim()), limit(1));
    const r = await getDocs(q);
    return r.empty ? null : conId<Persona>(r.docs[0]);
  }

  async obtenerPersona(tipo: 'madres' | 'padres', id: string): Promise<Persona | null> {
    const s = await getDoc(doc(db, tipo, id));
    return s.exists() ? conId<Persona>(s) : null;
  }

  async guardarPersona(tipo: 'madres' | 'padres', p: Persona): Promise<string> {
    const { id, establecimientoId, ...datos } = p;
    const b = writeBatch(db);
    const ref = id ? doc(db, tipo, id) : doc(collection(db, tipo));
    if (id) b.update(ref, { ...datos, ...this.sello() });
    else b.set(ref, { ...datos, establecimientoId: this.est, ...this.sello() });
    this.auditar(b, id ? 'actualizar' : 'crear', `${tipo}/${ref.id}`, { campos: Object.keys(datos) });
    await b.commit();
    return ref.id;
  }

  // ---------------- Registros clínicos ----------------
  async listarRegistros<T = RegistroGenerico>(ninoId: string, sub: SubColeccion, ...extra: QueryConstraint[]): Promise<T[]> {
    const campoOrden = sub === 'alertas' ? 'registradoEn' : 'fecha';
    const q = query(collection(db, 'ninos', ninoId, sub), ...extra, orderBy(campoOrden, 'desc'));
    return (await getDocs(q)).docs.map((d) => conId<T>(d));
  }

  async agregarRegistro(ninoId: string, sub: SubColeccion, datos: Record<string, unknown>): Promise<string> {
    const ref = doc(collection(db, 'ninos', ninoId, sub));
    const b = writeBatch(db);
    b.set(ref, {
      ...datos,
      ninoId,
      establecimientoId: this.est,
      registradoPor: this.uid,
      registradoEn: serverTimestamp(),
      ...this.sello(),
    });
    this.auditar(b, 'crear', `ninos/${ninoId}/${sub}/${ref.id}`);
    await b.commit();
    return ref.id;
  }

  async actualizarRegistro(ninoId: string, sub: SubColeccion, id: string, cambios: Record<string, unknown>): Promise<void> {
    const b = writeBatch(db);
    b.update(doc(db, 'ninos', ninoId, sub, id), { ...cambios, ...this.sello() });
    const motivo = (cambios['motivoCorreccion'] ?? cambios['justificacionCierre'] ?? null) as string | null;
    this.auditar(b, 'actualizar', `ninos/${ninoId}/${sub}/${id}`, { campos: Object.keys(cambios), motivo });
    await b.commit();
  }

  /** Consultas de grupo para agenda, alertas y estadísticas del establecimiento. */
  async listarGrupo<T>(sub: 'citas' | 'alertas' | 'controles' | 'hemoglobinas' | 'vacunas', ...extra: QueryConstraint[]): Promise<T[]> {
    const q = query(collectionGroup(db, sub), where('establecimientoId', '==', this.est), ...extra);
    return (await getDocs(q)).docs.map((d) => conId<T>(d));
  }

  // ---------------- Familia ----------------
  async misVinculaciones(): Promise<Vinculacion[]> {
    const q = query(collection(db, 'vinculaciones'), where('uid', '==', this.uid), where('estado', '==', 'verificada'));
    return (await getDocs(q)).docs.map((d) => conId<Vinculacion>(d));
  }

  async vinculacionesDeNino(ninoId: string): Promise<Vinculacion[]> {
    const q = query(collection(db, 'vinculaciones'), where('establecimientoId', '==', this.est), where('ninoId', '==', ninoId));
    return (await getDocs(q)).docs.map((d) => conId<Vinculacion>(d));
  }

  async vincularFamiliar(datos: { ninoId: string; email: string; parentesco: string; verificacion: string }) {
    const nino = await this.obtenerNino(datos.ninoId);
    if (!nino) throw new ErrorUsuario('Registro no encontrado.');
    if (nino.estado !== 'confirmado') throw new ErrorUsuario('Primero confirme el registro del niño.');
    const email = datos.email.trim().toLowerCase();
    const r = await getDocs(query(collection(db, 'usuarios'), where('email', '==', email), where('rol', '==', 'familia'),
      where('establecimientoId', '==', this.est), limit(1)));
    if (r.empty) throw new ErrorUsuario('No existe una cuenta de madre/padre con ese correo en este establecimiento. Pida al Administrador CRED que la cree.');
    const uid = r.docs[0].id;
    const id = `${uid}_${datos.ninoId}`;
    const b = writeBatch(db);
    b.set(doc(db, 'vinculaciones', id), {
      uid, email, ninoId: datos.ninoId, ninoCodigo: nino.codigo, establecimientoId: this.est,
      parentesco: datos.parentesco, verificacion: datos.verificacion.trim(),
      estado: 'verificada', verificadoPor: this.uid, verificadoEn: serverTimestamp(),
    });
    this.auditar(b, 'vincular_familiar', `vinculaciones/${id}`, { detalle: { parentesco: datos.parentesco } });
    await b.commit();
  }

  async revocarVinculacion(id: string, motivo: string) {
    const b = writeBatch(db);
    b.update(doc(db, 'vinculaciones', id), { estado: 'revocada', revocadaPor: this.uid, revocadaEn: serverTimestamp(), motivoRevocacion: motivo });
    this.auditar(b, 'revocar_vinculacion', `vinculaciones/${id}`, { motivo });
    await b.commit();
  }

  // ---------------- Usuarios ----------------
  async listarUsuarios(): Promise<Usuario[]> {
    const rol = this.auth.rol();
    const q = rol === 'superadmin'
      ? query(collection(db, 'usuarios'), orderBy('nombre'))
      : query(collection(db, 'usuarios'), where('establecimientoId', '==', this.est));
    return (await getDocs(q)).docs.map((d) => conId<Usuario>(d));
  }

  /**
   * Alta de usuario sin Cloud Functions: crea la cuenta en Authentication (instancia secundaria,
   * no cierra la sesión del administrador) y guarda su perfil con el rol. Las reglas validan
   * que el administrador pueda asignar ese rol en ese establecimiento.
   */
  async crearUsuario(datos: { email: string; nombre: string; password: string; rol: Rol; cargo?: string; establecimientoId?: string }) {
    const miRol = this.auth.rol()!;
    if (!ROLES_ADMINISTRABLES[miRol].includes(datos.rol)) throw new ErrorUsuario('No puede crear usuarios con ese rol.');
    const est = miRol === 'superadmin' ? (datos.rol === 'superadmin' ? null : datos.establecimientoId ?? null) : this.est;
    if (datos.rol !== 'superadmin' && !est) throw new ErrorUsuario('Seleccione el establecimiento.');
    const email = datos.email.trim().toLowerCase();
    const uid = await crearCuentaAuth(email, datos.password, datos.nombre);
    const b = writeBatch(db);
    b.set(doc(db, 'usuarios', uid), {
      nombre: datos.nombre, email, rol: datos.rol, cargo: datos.cargo ?? '', establecimientoId: est,
      activo: true, estado: 'activo', origen: 'app', creadoPor: this.uid, creadoEn: serverTimestamp(), ...this.sello(),
    });
    this.auditar(b, 'crear_usuario', `usuarios/${uid}`, { establecimientoId: est, detalle: { rol: datos.rol } });
    try {
      await b.commit();
    } catch (e) {
      throw new ErrorUsuario(`La cuenta ${email} se creó, pero no se pudo guardar su rol (${mensajeError(e)}). ` +
        'Cuando la persona ingrese aparecerá como «pendiente de rol» y podrá asignárselo desde aquí.');
    }
    return uid;
  }

  /** Activar/desactivar, cambiar rol o asignar rol a una cuenta pendiente. Nadie se modifica a sí mismo. */
  async actualizarUsuario(datos: { uid: string; activo?: boolean; rol?: Rol; establecimientoId?: string; nombre?: string; cargo?: string }) {
    if (datos.uid === this.uid) throw new ErrorUsuario('No puede modificar sus propios privilegios.');
    const ref = doc(db, 'usuarios', datos.uid);
    const actual = (await getDoc(ref)).data();
    if (!actual) throw new ErrorUsuario('Usuario no encontrado.');
    const cambios: Record<string, unknown> = {};
    if (actual['rol'] == null) {
      // Cuenta pendiente: el Superadministrador asigna rol y establecimiento, y la activa.
      if (!datos.rol) throw new ErrorUsuario('Seleccione un rol.');
      Object.assign(cambios, {
        rol: datos.rol, establecimientoId: datos.rol === 'superadmin' ? null : (datos.establecimientoId ?? null),
        activo: true, estado: 'activo',
      });
      if (datos.nombre && datos.nombre.length >= 3) cambios['nombre'] = datos.nombre;
      if (datos.cargo !== undefined) cambios['cargo'] = datos.cargo;
    } else {
      if (typeof datos.activo === 'boolean') cambios['activo'] = datos.activo;
      if (datos.rol) cambios['rol'] = datos.rol;
    }
    const b = writeBatch(db);
    b.update(ref, { ...cambios, ...this.sello() });
    this.auditar(b, actual['rol'] == null ? 'asignar_rol_pendiente' : 'actualizar_usuario', `usuarios/${datos.uid}`, {
      establecimientoId: (cambios['establecimientoId'] ?? actual['establecimientoId'] ?? null) as string | null,
      campos: Object.keys(cambios), detalle: { rol: cambios['rol'] ?? actual['rol'], activo: cambios['activo'] ?? actual['activo'] },
    });
    await b.commit();
  }

  // ---------------- Establecimientos ----------------
  async listarEstablecimientos(): Promise<Establecimiento[]> {
    return (await getDocs(query(collection(db, 'establecimientos'), orderBy('nombre')))).docs.map((d) => conId<Establecimiento>(d));
  }

  async obtenerEstablecimiento(id: string): Promise<Establecimiento | null> {
    const s = await getDoc(doc(db, 'establecimientos', id));
    return s.exists() ? conId<Establecimiento>(s) : null;
  }

  async guardarEstablecimiento(e: Establecimiento): Promise<void> {
    const { id, ...datos } = e;
    const b = writeBatch(db);
    b.set(doc(db, 'establecimientos', id), { ...datos, ...this.sello() }, { merge: true });
    this.auditar(b, 'guardar_establecimiento', `establecimientos/${id}`, { establecimientoId: id });
    await b.commit();
  }

  // ---------------- Recomendaciones ----------------
  async listarRecomendaciones(soloPublicadas = false): Promise<Recomendacion[]> {
    const q = soloPublicadas
      ? query(collection(db, 'recomendaciones'), where('publicada', '==', true))
      : query(collection(db, 'recomendaciones'));
    return (await getDocs(q)).docs.map((d) => conId<Recomendacion>(d));
  }

  async guardarRecomendacion(r: Omit<Recomendacion, 'id'> & { id?: string }): Promise<void> {
    const { id, ...datos } = r;
    const b = writeBatch(db);
    const ref = id ? doc(db, 'recomendaciones', id) : doc(collection(db, 'recomendaciones'));
    if (id) b.update(ref, { ...datos, ...this.sello() });
    else b.set(ref, { ...datos, ...this.sello() });
    this.auditar(b, id ? 'actualizar' : 'crear', `recomendaciones/${ref.id}`);
    await b.commit();
  }

  // ---------------- Auditoría ----------------
  async listarAuditoria(max = 200): Promise<RegistroGenerico[]> {
    const q = this.auth.rol() === 'superadmin'
      ? query(collection(db, 'auditoria'), orderBy('fecha', 'desc'), limit(max))
      : query(collection(db, 'auditoria'), where('establecimientoId', '==', this.est), orderBy('fecha', 'desc'), limit(max));
    return (await getDocs(q)).docs.map((d) => conId<RegistroGenerico>(d));
  }
}

export type { Alerta, Cita };
