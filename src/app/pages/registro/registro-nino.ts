import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {
  ALIMENTACION_ALTA, CONDICIONES_ALTA, ESTADOS_PROCEDIMIENTO, IDIOMAS, LUGARES_NACIMIENTO,
  PROCEDIMIENTOS_ATENCION_INMEDIATA, SERVICIOS_HOSPITALIZACION, TIPOS_PARTO,
} from '../../core/constants/catalogos';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aInputFecha, aInputFechaHora, deInputFecha, deInputFechaHora, formatoFechaHora } from '../../core/utils/fechas';
import { EstadoProcedimiento, Nino, Persona } from '../../core/models/models';
import { ConCambiosSinGuardar } from '../../core/guards';
import { Icono } from '../../shared/components/icono/icono';

interface PersonaForm {
  id?: string; dni: string; nombres: string; apellidoPaterno: string; apellidoMaterno: string;
  fechaNacimiento: string; celular: string; idioma: string; ocupacion: string; gradoInstruccion: string;
}
const personaVacia = (): PersonaForm => ({
  dni: '', nombres: '', apellidoPaterno: '', apellidoMaterno: '', fechaNacimiento: '', celular: '', idioma: '', ocupacion: '', gradoInstruccion: '',
});

export const PASOS = [
  { titulo: 'Identificación', desc: 'Datos del recién nacido' },
  { titulo: 'Nacimiento', desc: 'Fecha, lugar y parto' },
  { titulo: 'Antecedentes perinatales', desc: 'Edad gestacional y medidas' },
  { titulo: 'Madre', desc: 'Datos y domicilio' },
  { titulo: 'Padre', desc: 'Opcional' },
  { titulo: 'Atención inmediata', desc: 'Procedimientos' },
  { titulo: 'Hospitalización', desc: 'Si corresponde' },
  { titulo: 'Alta', desc: 'Condición e indicaciones' },
  { titulo: 'Confirmación', desc: 'Revisión y código' },
];

/** Rangos de plausibilidad para detectar errores de digitación (no son criterios clínicos). */
const RANGOS: Record<string, [number, number, string]> = {
  pesoNacerG: [300, 6500, 'g'], longitudCm: [25, 65, 'cm'], perimetroCefalicoCm: [18, 45, 'cm'],
  edadGestacionalSem: [20, 45, 'semanas'], edadGestacionalDias: [0, 6, 'días'], apgar1: [0, 10, ''], apgar5: [0, 10, ''],
  altitudM: [0, 6000, 'm'],
};

@Component({
  selector: 'app-registro-nino',
  imports: [FormsModule, RouterLink, Icono],
  templateUrl: './registro-nino.html',
  styleUrl: './registro-nino.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(window:beforeunload)': 'alCerrarVentana($event)' },
})
export class RegistroNino implements OnInit, ConCambiosSinGuardar {
  private datos = inject(DatosService);
  private router = inject(Router);
  readonly auth = inject(AuthService);

  /** Parámetro de ruta :id (ausente en "nuevo"). */
  readonly id = input<string>();

  readonly PASOS = PASOS;
  readonly PROCEDIMIENTOS = PROCEDIMIENTOS_ATENCION_INMEDIATA;
  readonly ESTADOS_PROCEDIMIENTO = ESTADOS_PROCEDIMIENTO;
  readonly TIPOS_PARTO = TIPOS_PARTO;
  readonly LUGARES = LUGARES_NACIMIENTO;
  readonly SERVICIOS_HOSP = SERVICIOS_HOSPITALIZACION;
  readonly CONDICIONES_ALTA = CONDICIONES_ALTA;
  readonly ALIMENTACION_ALTA = ALIMENTACION_ALTA;
  readonly IDIOMAS = IDIOMAS;

  readonly paso = signal(0);
  readonly cargando = signal(false);
  readonly guardando = signal(false);
  readonly confirmando = signal(false);
  readonly error = signal<string | null>(null);
  readonly aviso = signal<string | null>(null);
  readonly ultimoGuardado = signal<Date | null>(null);
  readonly ninoId = signal<string | null>(null);
  readonly estado = signal<'borrador' | 'confirmado'>('borrador');
  readonly codigoAsignado = signal<string | null>(null);
  readonly busquedaMadre = signal<string | null>(null);
  readonly busquedaPadre = signal<string | null>(null);
  /** Contador para recalcular validaciones tras cambios del formulario. */
  readonly version = signal(0);

  // ---------- Modelo del formulario ----------
  ident = { nombres: '', apellidoPaterno: '', apellidoMaterno: '', sexo: '' as '' | 'F' | 'M', dni: '', cnv: '', historiaClinica: '' };
  nac = { fechaHora: '', lugar: 'establecimiento', establecimientoNacimiento: 'Hospital Sub Regional de Andahuaylas', tipoParto: '' };
  ante: Record<string, number | null | string> = {
    edadGestacionalSem: null, edadGestacionalDias: null, pesoNacerG: null, longitudCm: null, perimetroCefalicoCm: null,
    apgar1: null, apgar5: null, reanimacion: '', complicaciones: '', condicion: '',
  };
  madre: PersonaForm = personaVacia();
  padre: PersonaForm = personaVacia();
  sinMadre = false;
  excepcionMadre = '';
  padreDespues = false;
  resid = { direccion: '', comunidad: '', distrito: '', provincia: 'Andahuaylas', departamento: 'Apurímac', altitudM: null as number | null, fuenteAltitud: '' };
  procedimientos: Record<string, EstadoProcedimiento> = Object.fromEntries(PROCEDIMIENTOS_ATENCION_INMEDIATA.items.map((p) => [p.clave, 'pendiente' as EstadoProcedimiento]));
  obsAtencion = '';
  hosp = { requiere: false, servicio: '', fechaIngreso: '', motivo: '', intervenciones: '', traslado: '' };
  alta = { fecha: '', condicion: '', alimentacion: '', indicaciones: '', primerControl: '' };
  motivoCambio = '';

  // ---------- Cambios sin guardar (usado por cambiosSinGuardarGuard) ----------
  private foto(): string {
    return JSON.stringify([this.ident, this.nac, this.ante, this.madre, this.padre, this.sinMadre, this.excepcionMadre,
      this.padreDespues, this.resid, this.procedimientos, this.obsAtencion, this.hosp, this.alta]);
  }
  private ultimaFoto = this.foto();
  private marcarGuardado() { this.ultimaFoto = this.foto(); }

  tieneCambiosSinGuardar(): boolean {
    return this.foto() !== this.ultimaFoto;
  }

  /** Aviso del navegador al cerrar o recargar la pestaña con cambios pendientes. */
  alCerrarVentana(e: BeforeUnloadEvent) {
    if (this.tieneCambiosSinGuardar()) e.preventDefault();
  }

  readonly faltantes = computed(() => {
    this.version();
    const f: string[] = [];
    if (!this.ident.sexo) f.push('Sexo del recién nacido (paso 1)');
    if (!deInputFechaHora(this.nac.fechaHora)) f.push('Fecha y hora de nacimiento (paso 2)');
    if (this.sinMadre) {
      if (this.excepcionMadre.trim().length < 10) f.push('Justificación de la excepción sin madre, mínimo 10 caracteres (paso 4)');
    } else if (!this.madre.nombres.trim() || !this.madre.apellidoPaterno.trim()) {
      f.push('Nombres y primer apellido de la madre (paso 4)');
    }
    return f;
  });

  readonly advertencias = computed(() => {
    this.version();
    const w: string[] = [];
    const revisar = (clave: string, valor: unknown, etiqueta: string) => {
      if (typeof valor !== 'number') return;
      const [min, max, u] = RANGOS[clave];
      if (valor < min || valor > max) w.push(`${etiqueta}: ${valor} ${u} está fuera del rango esperado (${min}–${max} ${u}). Verifique la digitación.`);
    };
    revisar('pesoNacerG', this.ante['pesoNacerG'], 'Peso al nacer');
    revisar('longitudCm', this.ante['longitudCm'], 'Longitud');
    revisar('perimetroCefalicoCm', this.ante['perimetroCefalicoCm'], 'Perímetro cefálico');
    revisar('edadGestacionalSem', this.ante['edadGestacionalSem'], 'Edad gestacional');
    revisar('edadGestacionalDias', this.ante['edadGestacionalDias'], 'Días adicionales de EG');
    revisar('apgar1', this.ante['apgar1'], 'Apgar al minuto');
    revisar('apgar5', this.ante['apgar5'], 'Apgar a los 5 minutos');
    revisar('altitudM', this.resid.altitudM, 'Altitud de residencia');
    const fn = deInputFechaHora(this.nac.fechaHora);
    if (fn && fn.toMillis() > Date.now() + 5 * 60_000) w.push('La fecha de nacimiento está en el futuro.');
    if (this.ident.dni && !/^\d{8}$/.test(this.ident.dni)) w.push('El DNI del recién nacido debe tener 8 dígitos.');
    if (!this.sinMadre && this.madre.dni && !/^\d{8}$/.test(this.madre.dni)) w.push('El DNI de la madre debe tener 8 dígitos.');
    return w;
  });

  readonly pendientesAtencion = computed(() => {
    this.version();
    return PROCEDIMIENTOS_ATENCION_INMEDIATA.items.filter((p) => this.procedimientos[p.clave] === 'pendiente').length;
  });

  async ngOnInit() {
    const id = this.id();
    if (!id) return;
    this.cargando.set(true);
    try {
      const n = await this.datos.obtenerNino(id);
      if (!n) { this.error.set('El registro no existe o no tiene acceso.'); return; }
      this.ninoId.set(n.id);
      this.estado.set(n.estado);
      this.codigoAsignado.set(n.codigo ?? null);
      this.cargarDesde(n);
      const [m, p] = await Promise.all([
        n.madreId ? this.datos.obtenerPersona('madres', n.madreId) : null,
        n.padreId ? this.datos.obtenerPersona('padres', n.padreId) : null,
      ]);
      if (m) this.madre = this.aForm(m);
      if (p) this.padre = this.aForm(p);
      this.paso.set(n.estado === 'confirmado' ? 0 : Math.min(n.pasoActual ?? 0, 8));
      this.marcarGuardado();
      this.version.update((v) => v + 1);
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  private cargarDesde(n: Nino) {
    const i = n.identificacion ?? {};
    this.ident = { nombres: i.nombres ?? '', apellidoPaterno: i.apellidoPaterno ?? '', apellidoMaterno: i.apellidoMaterno ?? '',
      sexo: i.sexo ?? '', dni: i.dni ?? '', cnv: i.cnv ?? '', historiaClinica: i.historiaClinica ?? '' };
    const na = n.nacimiento ?? {};
    this.nac = { fechaHora: aInputFechaHora(na.fechaHora), lugar: na.lugar ?? 'establecimiento',
      establecimientoNacimiento: na.establecimientoNacimiento ?? '', tipoParto: na.tipoParto ?? '' };
    this.ante = { ...this.ante, ...(n.antecedentes ?? {}) };
    this.sinMadre = !n.madreId && !!n.excepcionMadre;
    this.excepcionMadre = n.excepcionMadre ?? '';
    this.padreDespues = !n.padreId && !!n.padrePendiente;
    this.resid = { ...this.resid, ...(n.residencia ?? {}), altitudM: n.residencia?.altitudM ?? null };
    this.procedimientos = { ...this.procedimientos, ...(n.atencionInmediata?.procedimientos ?? {}) };
    this.obsAtencion = n.atencionInmediata?.observaciones ?? '';
    const h = n.hospitalizacion ?? {};
    this.hosp = { requiere: !!h.requiere, servicio: h.servicio ?? '', fechaIngreso: aInputFechaHora(h.fechaIngreso),
      motivo: h.motivo ?? '', intervenciones: h.intervenciones ?? '', traslado: h.traslado ?? '' };
    const a = n.alta ?? {};
    this.alta = { fecha: aInputFecha(a.fecha), condicion: a.condicion ?? '', alimentacion: a.alimentacion ?? '',
      indicaciones: a.indicaciones ?? '', primerControl: aInputFecha(a.primerControl) };
  }

  private aForm(p: Persona): PersonaForm {
    return { id: p.id, dni: p.dni ?? '', nombres: p.nombres ?? '', apellidoPaterno: p.apellidoPaterno ?? '',
      apellidoMaterno: p.apellidoMaterno ?? '', fechaNacimiento: aInputFecha(p.fechaNacimiento), celular: p.celular ?? '',
      idioma: p.idioma ?? '', ocupacion: p.ocupacion ?? '', gradoInstruccion: p.gradoInstruccion ?? '' };
  }

  private aPersona(f: PersonaForm): Persona {
    return { id: f.id, dni: f.dni.trim(), nombres: f.nombres.trim(), apellidoPaterno: f.apellidoPaterno.trim(),
      apellidoMaterno: f.apellidoMaterno.trim(), fechaNacimiento: deInputFecha(f.fechaNacimiento), celular: f.celular.trim(),
      idioma: f.idioma, ocupacion: f.ocupacion.trim(), gradoInstruccion: f.gradoInstruccion.trim() };
  }

  private tieneDatos(f: PersonaForm): boolean {
    return !!(f.dni.trim() || f.nombres.trim() || f.apellidoPaterno.trim());
  }

  cambio() { this.version.update((v) => v + 1); }

  private num(v: unknown): number | null {
    return typeof v === 'number' && !Number.isNaN(v) ? v : null;
  }

  /** Guarda el borrador (o la corrección de un registro confirmado). */
  async guardar(silencioso = false, pasoDestino?: number): Promise<boolean> {
    this.error.set(null);
    if (this.estado() === 'confirmado' && this.motivoCambio.trim().length < 4) {
      this.error.set('Indique el motivo de la modificación del registro confirmado.');
      return false;
    }
    this.guardando.set(true);
    try {
      let madreId: string | null = null;
      if (!this.sinMadre && this.tieneDatos(this.madre)) {
        madreId = await this.datos.guardarPersona('madres', this.aPersona(this.madre));
        this.madre.id = madreId;
      }
      let padreId: string | null = null;
      if (!this.padreDespues && this.tieneDatos(this.padre)) {
        padreId = await this.datos.guardarPersona('padres', this.aPersona(this.padre));
        this.padre.id = padreId;
      }
      const a = this.ante;
      const datos: Partial<Nino> = {
        pasoActual: pasoDestino ?? this.paso(),
        identificacion: { ...this.ident, sexo: this.ident.sexo || undefined, nombres: this.ident.nombres.trim(),
          apellidoPaterno: this.ident.apellidoPaterno.trim(), apellidoMaterno: this.ident.apellidoMaterno.trim() },
        nacimiento: { ...this.nac, fechaHora: deInputFechaHora(this.nac.fechaHora) },
        antecedentes: {
          edadGestacionalSem: this.num(a['edadGestacionalSem']), edadGestacionalDias: this.num(a['edadGestacionalDias']),
          pesoNacerG: this.num(a['pesoNacerG']), longitudCm: this.num(a['longitudCm']),
          perimetroCefalicoCm: this.num(a['perimetroCefalicoCm']), apgar1: this.num(a['apgar1']), apgar5: this.num(a['apgar5']),
          reanimacion: String(a['reanimacion'] ?? ''), complicaciones: String(a['complicaciones'] ?? ''), condicion: String(a['condicion'] ?? ''),
        },
        madreId,
        padreId,
        excepcionMadre: this.sinMadre ? this.excepcionMadre.trim() : '',
        padrePendiente: this.padreDespues,
        residencia: { ...this.resid, altitudM: this.num(this.resid.altitudM) },
        atencionInmediata: { procedimientos: this.procedimientos, observaciones: this.obsAtencion },
        hospitalizacion: { ...this.hosp, fechaIngreso: this.hosp.requiere ? deInputFechaHora(this.hosp.fechaIngreso) : null },
        alta: { ...this.alta, fecha: deInputFecha(this.alta.fecha), primerControl: deInputFecha(this.alta.primerControl) },
      };
      const id = this.ninoId();
      if (!id) {
        const nuevo = await this.datos.crearBorrador(datos);
        this.ninoId.set(nuevo);
        this.marcarGuardado();
        await this.router.navigate(['/ninos', nuevo, 'registro'], { replaceUrl: true });
      } else {
        await this.datos.guardarNino(id, datos, this.estado() === 'confirmado' ? this.motivoCambio.trim() : undefined);
        this.marcarGuardado();
      }
      this.ultimoGuardado.set(new Date());
      if (!silencioso) this.aviso.set(this.estado() === 'confirmado' ? 'Cambios guardados con su motivo.' : 'Borrador guardado.');
      return true;
    } catch (e) {
      this.error.set(mensajeError(e));
      return false;
    } finally {
      this.guardando.set(false);
    }
  }

  async irA(p: number) {
    if (p === this.paso()) return;
    this.aviso.set(null);
    const hayAlgo = this.ninoId() || this.ident.sexo || this.nac.fechaHora || this.ident.nombres;
    if (this.estado() === 'borrador' && hayAlgo) {
      if (!(await this.guardar(true, p))) return;
    }
    this.paso.set(p);
    this.version.update((v) => v + 1);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async buscarPersona(tipo: 'madres' | 'padres') {
    const f = tipo === 'madres' ? this.madre : this.padre;
    const sig = tipo === 'madres' ? this.busquedaMadre : this.busquedaPadre;
    if (!/^\d{8}$/.test(f.dni.trim())) { sig.set('Ingrese un DNI de 8 dígitos para buscar.'); return; }
    try {
      const p = await this.datos.buscarPersonaPorDni(tipo, f.dni);
      if (p) {
        const form = this.aForm(p);
        if (tipo === 'madres') this.madre = form; else this.padre = form;
        sig.set(`Persona ya registrada: se reutilizarán sus datos (${p.nombres} ${p.apellidoPaterno}). Puede actualizarlos.`);
      } else {
        sig.set('No hay registro previo con ese DNI. Complete los datos.');
        f.id = undefined;
      }
      this.cambio();
    } catch (e) {
      sig.set(mensajeError(e));
    }
  }

  async confirmar() {
    if (this.faltantes().length) return;
    if (!(await this.guardar(true))) return;
    this.confirmando.set(true);
    this.error.set(null);
    try {
      const codigo = await this.datos.confirmarRegistro(this.ninoId()!);
      this.codigoAsignado.set(codigo);
      this.estado.set('confirmado');
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.confirmando.set(false);
    }
  }

  async descartar() {
    if (!this.ninoId() || this.estado() !== 'borrador') return;
    if (!confirm('¿Descartar este borrador? Esta acción no se puede deshacer.')) return;
    try {
      await this.datos.descartarBorrador(this.ninoId()!);
      this.marcarGuardado();
      await this.router.navigate(['/ninos']);
    } catch (e) {
      this.error.set(mensajeError(e));
    }
  }

  textoProcedimiento(clave: string): string {
    return ESTADOS_PROCEDIMIENTO.find((e) => e.valor === this.procedimientos[clave])?.etiqueta ?? '';
  }

  formatoFechaHora = formatoFechaHora;
  vistaFechaHora(s: string): string {
    const t = deInputFechaHora(s);
    return t ? formatoFechaHora(t) : '—';
  }
  nombreNino(): string {
    return [this.ident.nombres, this.ident.apellidoPaterno, this.ident.apellidoMaterno].filter((x) => x.trim()).join(' ') || 'Sin nombre registrado';
  }
}
