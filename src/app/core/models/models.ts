import { Timestamp } from 'firebase/firestore';

export type Rol = 'superadmin' | 'admin_cred' | 'enfermera' | 'familia';

export const NOMBRE_ROL: Record<Rol, string> = {
  superadmin: 'Superadministrador técnico',
  admin_cred: 'Administrador CRED',
  enfermera: 'Enfermera / Profesional de salud',
  familia: 'Madre / Padre',
};

export interface Perfil {
  uid: string;
  email: string;
  nombre: string;
  cargo?: string;
  rol: Rol;
  establecimientoId: string | null;
}

export interface Usuario {
  id: string;
  nombre: string;
  email: string;
  /** null = cuenta creada fuera de la app, pendiente de que el Superadministrador le asigne rol. */
  rol: Rol | null;
  cargo?: string;
  establecimientoId: string | null;
  activo: boolean;
  estado?: 'pendiente' | 'activo';
  creadoEn?: Timestamp;
}

export interface Establecimiento {
  id: string;
  nombre: string;
  codigoRenipress?: string;
  departamento?: string;
  provincia?: string;
  distrito?: string;
  altitudM?: number;
  activo: boolean;
}

export type EstadoProcedimiento = 'pendiente' | 'realizado' | 'no_corresponde';

export interface Persona {
  id?: string;
  dni?: string;
  nombres?: string;
  apellidoPaterno?: string;
  apellidoMaterno?: string;
  fechaNacimiento?: Timestamp | null;
  celular?: string;
  idioma?: string;
  ocupacion?: string;
  gradoInstruccion?: string;
  establecimientoId?: string;
}

export interface Residencia {
  direccion?: string;
  comunidad?: string;
  distrito?: string;
  provincia?: string;
  departamento?: string;
  altitudM?: number | null;
  fuenteAltitud?: string;
}

export interface Nino {
  id: string;
  estado: 'borrador' | 'confirmado';
  codigo?: string;
  codigosAnteriores?: string[];
  qrToken?: string;
  establecimientoId: string;
  pasoActual?: number;
  identificacion: {
    nombres?: string;
    apellidoPaterno?: string;
    apellidoMaterno?: string;
    sexo?: 'F' | 'M';
    dni?: string;
    cnv?: string;
    historiaClinica?: string;
  };
  nacimiento: {
    fechaHora?: Timestamp | null;
    lugar?: string;
    establecimientoNacimiento?: string;
    tipoParto?: string;
  };
  antecedentes: {
    edadGestacionalSem?: number | null;
    edadGestacionalDias?: number | null;
    pesoNacerG?: number | null;
    longitudCm?: number | null;
    perimetroCefalicoCm?: number | null;
    apgar1?: number | null;
    apgar5?: number | null;
    reanimacion?: string;
    complicaciones?: string;
    condicion?: string;
  };
  madreId?: string | null;
  padreId?: string | null;
  excepcionMadre?: string;
  padrePendiente?: boolean;
  residencia: Residencia;
  atencionInmediata: { procedimientos: Record<string, EstadoProcedimiento>; observaciones?: string };
  hospitalizacion: {
    requiere?: boolean;
    servicio?: string;
    fechaIngreso?: Timestamp | null;
    motivo?: string;
    intervenciones?: string;
    traslado?: string;
  };
  alta: {
    fecha?: Timestamp | null;
    condicion?: string;
    alimentacion?: string;
    indicaciones?: string;
    primerControl?: Timestamp | null;
  };
  creadoPor?: string;
  creadoEn?: Timestamp;
  confirmadoEn?: Timestamp;
  actualizadoEn?: Timestamp;
  motivoCambio?: string;
}

/** Campos comunes a todo registro clínico (subcolecciones del niño). */
export interface RegistroBase {
  id: string;
  ninoId: string;
  establecimientoId: string;
  registradoPor: string;
  registradoEn?: Timestamp;
  fecha: Timestamp;
  motivoCorreccion?: string;
}

export interface Control extends RegistroBase {
  pesoKg?: number | null;
  medidaCm?: number | null;
  tipoMedida?: 'longitud' | 'talla';
  perimetroCefalicoCm?: number | null;
  observaciones?: string;
  profesional?: string;
}

export interface Hemoglobina extends RegistroBase {
  valorObservado: number;
  unidad: 'g/dL';
  tipoPrueba: string;
  altitudResidenciaM: number | null;
  fuenteAltitud?: string;
  ajusteAltitud: number | null;
  valorAjustado: number | null;
  clasificacion: string | null;
  estadoValidacion: 'pendiente_normativa' | 'validado';
  visibleFamilia: boolean;
  observaciones?: string;
}

export type EstadoCita = 'programada' | 'atendida' | 'no_asistio' | 'reprogramada' | 'cancelada';
export interface Cita extends RegistroBase {
  tipo: string;
  estado: EstadoCita;
  nota?: string;
  ninoCodigo?: string;
  ninoNombre?: string;
  historial?: { estado: EstadoCita; fecha: Timestamp; por: string; nota?: string }[];
}

export type EstadoAlerta = 'nueva' | 'en_revision' | 'derivada' | 'atendida' | 'en_seguimiento' | 'cerrada';
export interface Alerta extends Omit<RegistroBase, 'fecha'> {
  tipo: string;
  titulo: string;
  detalle: string;
  estado: EstadoAlerta;
  origen: 'automatica' | 'manual';
  servicio: string | null;
  ninoCodigo?: string;
  justificacionCierre?: string;
  historial: { estado: EstadoAlerta; fecha: Timestamp; por: string; nota?: string; servicio?: string | null }[];
}

export interface RegistroGenerico extends RegistroBase {
  [campo: string]: unknown;
}

export interface Vinculacion {
  id: string;
  uid: string;
  email: string;
  ninoId: string;
  ninoCodigo: string;
  parentesco: string;
  estado: 'verificada' | 'revocada';
  establecimientoId: string;
}

export interface Recomendacion {
  id: string;
  tema: string;
  texto: string;
  fuente: string;
  edadMinMeses: number;
  edadMaxMeses: number;
  publicada: boolean;
}
