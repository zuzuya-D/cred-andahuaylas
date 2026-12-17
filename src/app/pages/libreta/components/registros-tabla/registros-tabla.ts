import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Timestamp } from 'firebase/firestore';
import { DatosService, mensajeError, SubColeccion } from '../../../../core/services/datos.service';
import { aInputFecha, deInputFecha, formatoFecha } from '../../../../core/utils/fechas';
import { RegistroGenerico } from '../../../../core/models/models';
import { Icono } from '../../../../shared/components/icono/icono';

export interface CampoDef {
  clave: string;
  etiqueta: string;
  tipo: 'fecha' | 'numero' | 'texto' | 'area' | 'opciones' | 'check';
  requerido?: boolean;
  unidad?: string;
  paso?: number;
  min?: number;
  max?: number;
  opciones?: string[] | { valor: string; etiqueta: string }[];
  ayuda?: string;
  enTabla?: boolean;
  ancho?: 1 | 2;
}

export interface ColumnaCalculada {
  titulo: string;
  valor: (r: RegistroGenerico) => string;
  clase?: (r: RegistroGenerico) => string;
}

/** Tabla + formulario genérico para registros clínicos de una subcolección del niño. */
@Component({
  selector: 'app-registros-tabla',
  imports: [FormsModule, Icono],
  templateUrl: './registros-tabla.html',
  styleUrl: './registros-tabla.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class RegistrosTabla {
  private datos = inject(DatosService);

  readonly ninoId = input.required<string>();
  readonly sub = input.required<SubColeccion>();
  readonly titulo = input.required<string>();
  readonly campos = input.required<CampoDef[]>();
  readonly registros = input.required<RegistroGenerico[]>();
  readonly calculadas = input<ColumnaCalculada[]>([]);
  readonly editable = input(false);
  readonly fijos = input<Record<string, unknown>>({});
  readonly iniciales = input<Record<string, unknown>>({});
  readonly textoNuevo = input('Nuevo registro');
  readonly textoVacio = input('Aún no hay registros.');
  readonly guardado = output<void>();

  readonly formAbierto = signal(false);
  readonly editandoId = signal<string | null>(null);
  readonly guardando = signal(false);
  readonly error = signal<string | null>(null);
  readonly version = signal(0);
  modelo: Record<string, unknown> = {};
  motivo = '';

  readonly columnas = computed(() => this.campos().filter((c) => c.enTabla !== false && c.tipo !== 'area' || c.enTabla === true));

  readonly avisos = computed(() => {
    this.version();
    return this.campos()
      .filter((c) => c.tipo === 'numero' && typeof this.modelo[c.clave] === 'number')
      .filter((c) => (c.min !== undefined && (this.modelo[c.clave] as number) < c.min) || (c.max !== undefined && (this.modelo[c.clave] as number) > c.max))
      .map((c) => `${c.etiqueta}: ${this.modelo[c.clave]} ${c.unidad ?? ''} está fuera del rango esperado (${c.min}–${c.max}).`);
  });

  opciones(c: CampoDef): { valor: string; etiqueta: string }[] {
    return (c.opciones ?? []).map((o) => (typeof o === 'string' ? { valor: o, etiqueta: o } : o));
  }

  mostrar(c: CampoDef, r: RegistroGenerico): string {
    const v = r[c.clave];
    if (v === null || v === undefined || v === '') return '—';
    if (c.tipo === 'fecha') return formatoFecha(v as Timestamp);
    if (c.tipo === 'check') return v ? 'Sí' : 'No';
    if (c.tipo === 'numero') return (v as number).toLocaleString('es-PE', { maximumFractionDigits: 2 });
    if (c.tipo === 'opciones') return this.opciones(c).find((o) => o.valor === v)?.etiqueta ?? String(v);
    return String(v);
  }

  abrir() {
    this.modelo = { fecha: aInputFecha(new Date()), ...this.iniciales() };
    this.editandoId.set(null);
    this.motivo = '';
    this.error.set(null);
    this.formAbierto.set(true);
    this.version.update((v) => v + 1);
  }

  corregir(r: RegistroGenerico) {
    this.modelo = {};
    for (const c of this.campos()) {
      this.modelo[c.clave] = c.tipo === 'fecha' ? aInputFecha(r[c.clave] as Timestamp) : r[c.clave] ?? (c.tipo === 'check' ? false : '');
    }
    this.editandoId.set(r.id);
    this.motivo = '';
    this.error.set(null);
    this.formAbierto.set(true);
  }

  cerrar() {
    this.formAbierto.set(false);
    this.editandoId.set(null);
  }

  async guardar() {
    this.version.update((v) => v + 1);
    this.error.set(null);
    const datos: Record<string, unknown> = {};
    for (const c of this.campos()) {
      let v = this.modelo[c.clave];
      if (c.tipo === 'fecha') v = deInputFecha(String(v ?? ''));
      if (c.tipo === 'numero') v = typeof v === 'number' && !Number.isNaN(v) ? v : null;
      if (c.tipo === 'check') v = !!v;
      if (typeof v === 'string') v = v.trim();
      if (c.requerido && (v === null || v === '' || v === undefined)) {
        this.error.set(`Complete el campo obligatorio: ${c.etiqueta}.`);
        return;
      }
      datos[c.clave] = v;
    }
    const fecha = datos['fecha'] as Timestamp | null;
    if (fecha && fecha.toMillis() > Date.now() + 86_400_000 && this.sub() !== 'citas') {
      this.error.set('La fecha no puede ser futura.');
      return;
    }
    if (this.editandoId() && this.motivo.trim().length < 4) {
      this.error.set('Indique el motivo de la corrección.');
      return;
    }
    this.guardando.set(true);
    try {
      if (this.editandoId()) {
        await this.datos.actualizarRegistro(this.ninoId(), this.sub(), this.editandoId()!, { ...datos, motivoCorreccion: this.motivo.trim() });
      } else {
        await this.datos.agregarRegistro(this.ninoId(), this.sub(), { ...datos, ...this.fijos() });
      }
      this.cerrar();
      this.guardado.emit();
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.guardando.set(false);
    }
  }
}
