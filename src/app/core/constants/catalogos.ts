/**
 * Catálogos del sistema.
 *
 * IMPORTANTE: los catálogos marcados con `validado: false` son una base de trabajo
 * que Enfermería debe contrastar con la norma vigente antes del uso institucional.
 * Ver PENDIENTES_VALIDACION_ENFERMERIA.md.
 */
import { EstadoAlerta, EstadoCita, EstadoProcedimiento } from '../models/models';

export interface Opcion { valor: string; etiqueta: string }

/** Procedimientos de atención inmediata del recién nacido – contrastar con NTS N.º 214-MINSA/DGIESP-2024. */
export const PROCEDIMIENTOS_ATENCION_INMEDIATA = {
  validado: false,
  fuente: 'NTS N.º 214-MINSA/DGIESP-2024 (pendiente de contraste)',
  items: [
    { clave: 'secado_abrigo', etiqueta: 'Secado y abrigo' },
    { clave: 'contacto_piel', etiqueta: 'Contacto piel a piel con la madre' },
    { clave: 'pinzamiento_cordon', etiqueta: 'Pinzamiento oportuno del cordón umbilical' },
    { clave: 'lactancia_primera_hora', etiqueta: 'Inicio de lactancia materna en la primera hora' },
    { clave: 'identificacion', etiqueta: 'Identificación del recién nacido' },
    { clave: 'profilaxis_ocular', etiqueta: 'Profilaxis ocular' },
    { clave: 'vitamina_k', etiqueta: 'Administración de vitamina K' },
    { clave: 'examen_fisico', etiqueta: 'Examen físico del recién nacido' },
    { clave: 'antropometria', etiqueta: 'Antropometría' },
    { clave: 'vacuna_bcg', etiqueta: 'Vacuna BCG' },
    { clave: 'vacuna_hvb', etiqueta: 'Vacuna contra hepatitis B (HvB)' },
  ],
};

export const ESTADOS_PROCEDIMIENTO: { valor: EstadoProcedimiento; etiqueta: string }[] = [
  { valor: 'pendiente', etiqueta: 'Pendiente' },
  { valor: 'realizado', etiqueta: 'Realizado' },
  { valor: 'no_corresponde', etiqueta: 'No corresponde' },
];

/** Nombres de vacunas para el registro – contrastar con el Calendario Nacional de Vacunación vigente. */
export const VACUNAS = {
  validado: false,
  fuente: 'Calendario Nacional de Vacunación (pendiente de contraste con la norma vigente)',
  items: [
    'BCG', 'Hepatitis B (HvB)', 'Pentavalente', 'Antipolio inactivada (IPV)', 'Antipolio oral',
    'Rotavirus', 'Neumococo', 'Influenza pediátrica', 'SPR (sarampión, paperas, rubéola)',
    'Varicela', 'Hepatitis A', 'Fiebre amarilla', 'DPT (refuerzo)', 'Otra',
  ],
};

export const TIPOS_PARTO: Opcion[] = [
  { valor: 'vaginal', etiqueta: 'Vaginal' },
  { valor: 'cesarea', etiqueta: 'Cesárea' },
];

export const LUGARES_NACIMIENTO: Opcion[] = [
  { valor: 'establecimiento', etiqueta: 'Establecimiento de salud' },
  { valor: 'domicilio', etiqueta: 'Domicilio' },
  { valor: 'trayecto', etiqueta: 'En el trayecto' },
  { valor: 'otro', etiqueta: 'Otro' },
];

export const SERVICIOS: string[] = ['Neonatología', 'Pediatría', 'Emergencia', 'UCIN', 'Nutrición', 'Otra especialidad'];

export const SERVICIOS_HOSPITALIZACION: string[] = ['Alojamiento conjunto', 'Neonatología', 'UCIN', 'Pediatría', 'Otro'];

export const CONDICIONES_ALTA: string[] = ['Alta médica', 'Alta voluntaria', 'Referido a otro establecimiento', 'Otra'];

export const ALIMENTACION_ALTA: string[] = ['Lactancia materna exclusiva', 'Lactancia mixta', 'Fórmula', 'Otra'];

export const IDIOMAS: string[] = ['Castellano', 'Quechua', 'Castellano y quechua', 'Otro'];

export const TIPOS_PRUEBA_HB: string[] = ['Hemoglobinómetro (sangre capilar)', 'Laboratorio (sangre venosa)', 'Otro'];

export const TIPOS_CITA: string[] = ['Control CRED', 'Vacunación', 'Dosaje de hemoglobina', 'Consejería', 'Visita domiciliaria', 'Otro'];

export const ESTADOS_CITA: Record<EstadoCita, { etiqueta: string; clase: string }> = {
  programada: { etiqueta: 'Programada', clase: 'info' },
  atendida: { etiqueta: 'Atendida', clase: 'ok' },
  no_asistio: { etiqueta: 'No asistió', clase: 'alerta' },
  reprogramada: { etiqueta: 'Reprogramada', clase: 'aviso' },
  cancelada: { etiqueta: 'Cancelada', clase: '' },
};

export const ESTADOS_ALERTA: Record<EstadoAlerta, { etiqueta: string; clase: string }> = {
  nueva: { etiqueta: 'Nueva', clase: 'alerta' },
  en_revision: { etiqueta: 'En revisión', clase: 'aviso' },
  derivada: { etiqueta: 'Derivada', clase: 'info' },
  atendida: { etiqueta: 'Atendida', clase: 'ok' },
  en_seguimiento: { etiqueta: 'En seguimiento', clase: 'info' },
  cerrada: { etiqueta: 'Cerrada', clase: '' },
};

export const PARENTESCOS: string[] = ['Madre', 'Padre', 'Tutor legal'];
