import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { Timestamp, where } from 'firebase/firestore';
import QRCode from 'qrcode';
import { AuthService } from '../../core/services/auth.service';
import {
  ESTADOS_ALERTA, ESTADOS_CITA, ESTADOS_PROCEDIMIENTO, PARENTESCOS, PROCEDIMIENTOS_ATENCION_INMEDIATA, SERVICIOS,
  TIPOS_CITA, TIPOS_PRUEBA_HB, VACUNAS,
} from '../../core/constants/catalogos';
import { DatosService, mensajeError, SubColeccion } from '../../core/services/datos.service';
import { aDate, deInputFecha, edadCorregidaDias, edadExacta, formatoFecha, formatoFechaHora } from '../../core/utils/fechas';
import {
  Alerta, Cita, EstadoAlerta, EstadoCita, Nino, Persona, Recomendacion, RegistroGenerico, Vinculacion,
} from '../../core/models/models';
import { PuntoLinea, GraficoLinea } from '../../shared/components/graficos/grafico-linea';
import { Icono } from '../../shared/components/icono/icono';
import { CampoDef, ColumnaCalculada, RegistrosTabla } from './components/registros-tabla/registros-tabla';
import { nombreCompleto } from '../../core/utils/nino.utils';

type Pestana =
  | 'resumen' | 'datos' | 'nacimiento' | 'controles' | 'crecimiento' | 'desarrollo' | 'vacunas' | 'hemoglobina'
  | 'alimentacion' | 'suplementacion' | 'citas' | 'alertas' | 'historial' | 'recomendaciones';

const PESTANAS_PERSONAL: { id: Pestana; texto: string }[] = [
  { id: 'resumen', texto: 'Resumen' }, { id: 'datos', texto: 'Datos personales' }, { id: 'nacimiento', texto: 'Nacimiento y antecedentes' },
  { id: 'controles', texto: 'Controles CRED' }, { id: 'crecimiento', texto: 'Crecimiento' }, { id: 'desarrollo', texto: 'Desarrollo' },
  { id: 'vacunas', texto: 'Vacunas' }, { id: 'hemoglobina', texto: 'Hemoglobina' }, { id: 'alimentacion', texto: 'Alimentación' },
  { id: 'suplementacion', texto: 'Suplementación' }, { id: 'citas', texto: 'Citas' }, { id: 'alertas', texto: 'Alertas' },
  { id: 'historial', texto: 'Historial' },
];
const PESTANAS_FAMILIA: { id: Pestana; texto: string }[] = [
  { id: 'resumen', texto: 'Resumen' }, { id: 'crecimiento', texto: 'Crecimiento' }, { id: 'controles', texto: 'Controles' },
  { id: 'vacunas', texto: 'Vacunas' }, { id: 'hemoglobina', texto: 'Hemoglobina' }, { id: 'citas', texto: 'Citas' },
  { id: 'recomendaciones', texto: 'Recomendaciones' },
];

@Component({
  selector: 'app-libreta',
  imports: [FormsModule, RouterLink, Icono, RegistrosTabla, GraficoLinea],
  templateUrl: './libreta.html',
  styleUrl: './libreta.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Libreta implements OnInit {
  readonly auth = inject(AuthService);
  private datos = inject(DatosService);
  private router = inject(Router);
  private ruta = inject(ActivatedRoute);

  readonly id = input.required<string>();
  readonly pestana = input<string>();

  readonly modoFamilia = !!this.ruta.snapshot.data['modoFamilia'];
  readonly editable = this.auth.esPersonal();
  readonly pestanas = this.modoFamilia ? PESTANAS_FAMILIA : PESTANAS_PERSONAL;
  readonly activa = signal<Pestana>('resumen');

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly nino = signal<Nino | null>(null);
  readonly madre = signal<Persona | null>(null);
  readonly padre = signal<Persona | null>(null);
  readonly reg = signal<Record<string, RegistroGenerico[]>>({});
  readonly vinculaciones = signal<Vinculacion[]>([]);
  readonly recomendaciones = signal<Recomendacion[]>([]);
  readonly qr = signal<string | null>(null);

  // Catálogos para la plantilla
  readonly ESTADOS_ALERTA = ESTADOS_ALERTA;
  readonly ESTADOS_CITA = ESTADOS_CITA;
  readonly ESTADOS_PROC = ESTADOS_PROCEDIMIENTO;
  readonly PROCEDIMIENTOS = PROCEDIMIENTOS_ATENCION_INMEDIATA;
  readonly SERVICIOS = SERVICIOS;
  readonly TIPOS_CITA = TIPOS_CITA;
  readonly PARENTESCOS = PARENTESCOS;
  readonly listaEstadosAlerta = Object.entries(ESTADOS_ALERTA).map(([valor, e]) => ({ valor: valor as EstadoAlerta, etiqueta: e.etiqueta }));
  readonly formatoFecha = formatoFecha;
  readonly formatoFechaHora = formatoFechaHora;
  readonly nombre = computed(() => (this.nino() ? nombreCompleto(this.nino()!) : ''));

  // ---------- Definición de formularios ----------
  readonly camposControl: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha del control', tipo: 'fecha', requerido: true },
    { clave: 'pesoKg', etiqueta: 'Peso', tipo: 'numero', unidad: 'kg', paso: 0.001, min: 0.3, max: 40 },
    { clave: 'tipoMedida', etiqueta: 'Tipo de medición', tipo: 'opciones', requerido: true,
      opciones: [{ valor: 'longitud', etiqueta: 'Longitud (acostado)' }, { valor: 'talla', etiqueta: 'Talla (de pie)' }],
      ayuda: 'Longitud acostado o talla de pie, según la técnica aplicada.' },
    { clave: 'medidaCm', etiqueta: 'Longitud / talla', tipo: 'numero', unidad: 'cm', paso: 0.1, min: 25, max: 130 },
    { clave: 'perimetroCefalicoCm', etiqueta: 'Perímetro cefálico', tipo: 'numero', unidad: 'cm', paso: 0.1, min: 18, max: 60 },
    { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'area' },
  ];
  readonly calcControl: ColumnaCalculada[] = [
    { titulo: 'Edad', valor: (r) => this.edadEn(r['fecha'] as Timestamp) },
    { titulo: 'IMC (kg/m²)', valor: (r) => this.imc(r) },
    { titulo: 'Clasificación OMS', valor: () => 'Pendiente de validación', clase: () => 'pendiente-validacion' },
  ];
  readonly camposDesarrollo: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha de evaluación', tipo: 'fecha', requerido: true },
    { clave: 'instrumento', etiqueta: 'Instrumento de evaluación', tipo: 'texto', requerido: true, ayuda: 'Según la NTS CRED vigente.' },
    { clave: 'area', etiqueta: 'Área evaluada', tipo: 'texto' },
    { clave: 'resultado', etiqueta: 'Resultado registrado', tipo: 'texto', requerido: true, ayuda: 'Tal como lo determina el profesional.' },
    { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'area' },
  ];
  readonly camposVacuna: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha de aplicación', tipo: 'fecha', requerido: true },
    { clave: 'vacuna', etiqueta: 'Vacuna', tipo: 'opciones', requerido: true, opciones: VACUNAS.items },
    { clave: 'dosis', etiqueta: 'Dosis', tipo: 'texto', requerido: true, ayuda: 'Ej.: 1.ª dosis, refuerzo' },
    { clave: 'lote', etiqueta: 'Lote', tipo: 'texto' },
    { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'area' },
  ];
  readonly camposHb: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha de la medición', tipo: 'fecha', requerido: true },
    { clave: 'valorObservado', etiqueta: 'Hemoglobina observada', tipo: 'numero', unidad: 'g/dL', paso: 0.1, min: 4, max: 22, requerido: true },
    { clave: 'tipoPrueba', etiqueta: 'Tipo de prueba', tipo: 'opciones', requerido: true, opciones: TIPOS_PRUEBA_HB },
    { clave: 'altitudResidenciaM', etiqueta: 'Altitud de residencia', tipo: 'numero', unidad: 'm', paso: 1, min: 0, max: 6000,
      ayuda: 'De la residencia del niño al momento de la medición, no del hospital.' },
    { clave: 'fuenteAltitud', etiqueta: 'Fuente de la altitud', tipo: 'texto' },
    { clave: 'visibleFamilia', etiqueta: 'Autorizar visualización en el portal familiar', tipo: 'check' },
    { clave: 'observaciones', etiqueta: 'Observaciones', tipo: 'area' },
  ];
  readonly fijosHb = { unidad: 'g/dL', ajusteAltitud: null, valorAjustado: null, clasificacion: null, estadoValidacion: 'pendiente_normativa' };
  readonly calcHb: ColumnaCalculada[] = [
    { titulo: 'Edad', valor: (r) => this.edadEn(r['fecha'] as Timestamp) },
    { titulo: 'Hb ajustada', valor: (r) => (r['valorAjustado'] != null ? `${r['valorAjustado']} g/dL` : 'Pendiente (NTS 213)'),
      clase: (r) => (r['valorAjustado'] != null ? '' : 'pendiente-validacion') },
    { titulo: 'Clasificación', valor: (r) => (r['clasificacion'] as string) ?? 'Pendiente de validación',
      clase: (r) => (r['clasificacion'] ? 'badge info' : 'pendiente-validacion') },
  ];
  readonly camposAlimentacion: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha', tipo: 'fecha', requerido: true },
    { clave: 'tipo', etiqueta: 'Tipo de alimentación', tipo: 'opciones', requerido: true,
      opciones: ['Lactancia materna exclusiva', 'Lactancia materna y fórmula', 'Fórmula', 'Alimentación complementaria', 'Alimentación familiar', 'Otra'] },
    { clave: 'detalle', etiqueta: 'Detalle / consejería brindada', tipo: 'area' },
  ];
  readonly camposSuplementacion: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha de entrega', tipo: 'fecha', requerido: true },
    { clave: 'producto', etiqueta: 'Producto', tipo: 'texto', requerido: true },
    { clave: 'indicacion', etiqueta: 'Indicación del profesional', tipo: 'texto', requerido: true, ancho: 2,
      ayuda: 'Dosis e indicación según criterio profesional y norma vigente. El sistema no calcula dosis.' },
    { clave: 'cantidadEntregada', etiqueta: 'Cantidad entregada', tipo: 'texto' },
    { clave: 'observaciones', etiqueta: 'Observaciones / adherencia', tipo: 'area' },
  ];
  readonly camposEvolucion: CampoDef[] = [
    { clave: 'fecha', etiqueta: 'Fecha', tipo: 'fecha', requerido: true },
    { clave: 'servicio', etiqueta: 'Servicio', tipo: 'opciones', opciones: ['Alojamiento conjunto', 'Neonatología', 'UCIN', 'Pediatría', 'Otro'] },
    { clave: 'evolucion', etiqueta: 'Evolución', tipo: 'area', requerido: true, enTabla: true },
    { clave: 'intervenciones', etiqueta: 'Intervenciones', tipo: 'area' },
  ];

  // ---------- Derivados ----------
  readonly fechaNac = computed(() => aDate(this.nino()?.nacimiento.fechaHora));
  readonly edadActual = computed(() => (this.fechaNac() ? edadExacta(this.fechaNac()!, new Date()) : null));
  readonly edadCorregida = computed(() => {
    const n = this.nino(); const f = this.fechaNac();
    if (!n || !f || !n.antecedentes.edadGestacionalSem) return null;
    const d = edadCorregidaDias(f, new Date(), n.antecedentes.edadGestacionalSem, n.antecedentes.edadGestacionalDias ?? 0);
    if (d === null) return null;
    if (d < 0) return `${-d} días antes de la fecha probable de término`;
    return `${Math.floor(d / 30.4375)} meses, ${Math.round(d % 30.4375)} días (aprox.)`;
  });
  readonly controles = computed(() => this.reg()['controles'] ?? []);
  readonly ultimoControl = computed(() => this.controles()[0] ?? null);
  readonly hemoglobinas = computed(() => this.reg()['hemoglobinas'] ?? []);
  readonly citas = computed(() => (this.reg()['citas'] ?? []) as unknown as Cita[]);
  readonly alertas = computed(() => (this.reg()['alertas'] ?? []) as unknown as Alerta[]);
  readonly alertasAbiertas = computed(() => this.alertas().filter((a) => a.estado !== 'cerrada'));
  readonly proximaCita = computed(() =>
    [...this.citas()].filter((c) => c.estado === 'programada' && c.fecha.toMillis() >= Date.now() - 86_400_000)
      .sort((a, b) => a.fecha.toMillis() - b.fecha.toMillis())[0] ?? null);

  readonly serieP = computed(() => this.serie('pesoKg', 'kg'));
  readonly serieT = computed(() => this.serie('medidaCm', 'cm'));
  readonly seriePC = computed(() => this.serie('perimetroCefalicoCm', 'cm'));
  readonly serieHb = computed<PuntoLinea[]>(() =>
    this.hemoglobinas().filter((h) => typeof h['valorObservado'] === 'number').map((h) => ({
      fecha: aDate(h['fecha'] as Timestamp)!,
      valor: h['valorObservado'] as number,
      lineas: [formatoFecha(h['fecha'] as Timestamp), `Edad: ${this.edadEn(h['fecha'] as Timestamp)}`,
        `Valor observado (sin ajuste)`, `Fuente: ${h['tipoPrueba'] ?? 'registro CRED'}`],
    })));

  readonly historial = computed(() => {
    const etiquetas: Record<string, string> = { controles: 'Control CRED', hemoglobinas: 'Hemoglobina', vacunas: 'Vacuna',
      desarrollo: 'Desarrollo', alimentacion: 'Alimentación', suplementacion: 'Suplementación', evoluciones: 'Evolución',
      citas: 'Cita', alertas: 'Alerta' };
    const items: { fecha: Date; tipo: string; detalle: string }[] = [];
    for (const [sub, lista] of Object.entries(this.reg())) {
      for (const r of lista) {
        const f = aDate((r['fecha'] ?? r['registradoEn']) as Timestamp);
        if (!f) continue;
        items.push({ fecha: f, tipo: etiquetas[sub] ?? sub, detalle: this.resumenRegistro(sub, r) });
      }
    }
    const n = this.nino();
    if (n?.nacimiento.fechaHora) items.push({ fecha: aDate(n.nacimiento.fechaHora)!, tipo: 'Nacimiento', detalle: 'Registro de nacimiento' });
    return items.sort((a, b) => b.fecha.getTime() - a.fecha.getTime());
  });

  readonly recomendacionesEdad = computed(() => {
    const m = this.edadActual()?.mesesTotales ?? 0;
    return this.recomendaciones().filter((r) => m >= r.edadMinMeses && m <= r.edadMaxMeses);
  });

  // ---------- Formularios propios (citas, alertas, vinculación) ----------
  nuevaCita = { fecha: '', tipo: 'Control CRED', nota: '' };
  nuevaAlerta = { titulo: '', detalle: '' };
  gestion: { alerta: Alerta | null; estado: EstadoAlerta; servicio: string; nota: string; justificacion: string } =
    { alerta: null, estado: 'en_revision', servicio: '', nota: '', justificacion: '' };
  reprog: { cita: Cita | null; fecha: string; nota: string } = { cita: null, fecha: '', nota: '' };
  vinc = { email: '', parentesco: 'Madre', verificacion: '' };
  motivoCodigo = '';
  readonly ocupado = signal(false);

  ngOnInit() {
    const p = this.pestana() as Pestana | undefined;
    if (p && this.pestanas.some((x) => x.id === p)) this.activa.set(p);
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const n = await this.datos.obtenerNino(this.id());
      if (!n) { this.error.set('No se encontró el registro o no tiene autorización para verlo.'); return; }
      if (n.estado === 'borrador' && !this.modoFamilia) {
        await this.router.navigate(['/ninos', n.id, 'registro'], { replaceUrl: true });
        return;
      }
      this.nino.set(n);
      if (this.modoFamilia) {
        const [c, v, ci, d, h, rec] = await Promise.all([
          this.datos.listarRegistros(n.id, 'controles'), this.datos.listarRegistros(n.id, 'vacunas'),
          this.datos.listarRegistros(n.id, 'citas'), this.datos.listarRegistros(n.id, 'desarrollo'),
          this.datos.listarRegistros(n.id, 'hemoglobinas', where('visibleFamilia', '==', true)),
          this.datos.listarRecomendaciones(true),
        ]);
        this.reg.set({ controles: c, vacunas: v, citas: ci, desarrollo: d, hemoglobinas: h });
        this.recomendaciones.set(rec);
      } else {
        const subs: SubColeccion[] = ['controles', 'hemoglobinas', 'vacunas', 'desarrollo', 'alimentacion', 'suplementacion', 'evoluciones', 'citas', 'alertas'];
        const [listas, m, p, vin] = await Promise.all([
          Promise.all(subs.map((s) => this.datos.listarRegistros(n.id, s))),
          n.madreId ? this.datos.obtenerPersona('madres', n.madreId) : null,
          n.padreId ? this.datos.obtenerPersona('padres', n.padreId) : null,
          this.datos.vinculacionesDeNino(n.id),
        ]);
        this.reg.set(Object.fromEntries(subs.map((s, i) => [s, listas[i]])));
        this.madre.set(m); this.padre.set(p); this.vinculaciones.set(vin);
        if (n.qrToken) {
          this.qr.set(await QRCode.toDataURL(`${location.origin}/ninos?qr=${n.qrToken}`, { margin: 1, width: 180, color: { dark: '#0f4c5c' } }));
        }
      }
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  async recargar(sub: SubColeccion) {
    try {
      const lista = await this.datos.listarRegistros(this.id(), sub);
      this.reg.update((r) => ({ ...r, [sub]: lista }));
    } catch (e) {
      this.error.set(mensajeError(e));
    }
  }

  cambiarPestana(p: Pestana) {
    this.activa.set(p);
    this.mensaje.set(null);
    this.router.navigate([], { queryParams: { pestana: p }, replaceUrl: true });
  }

  edadEn(t: Timestamp | null | undefined): string {
    const f = this.fechaNac(); const d = aDate(t);
    return f && d ? (edadExacta(f, d)?.texto ?? '—') : '—';
  }

  imc(r: RegistroGenerico): string {
    const p = r['pesoKg'] as number | null; const t = r['medidaCm'] as number | null;
    if (!p || !t) return '—';
    return (p / Math.pow(t / 100, 2)).toFixed(1);
  }

  private serie(campo: string, unidad: string): PuntoLinea[] {
    return this.controles().filter((c) => typeof c[campo] === 'number').map((c) => ({
      fecha: aDate(c['fecha'] as Timestamp)!,
      valor: c[campo] as number,
      lineas: [
        formatoFecha(c['fecha'] as Timestamp),
        `Edad: ${this.edadEn(c['fecha'] as Timestamp)}`,
        campo === 'medidaCm' ? (c['tipoMedida'] === 'talla' ? 'Talla de pie' : 'Longitud acostado') : `Unidad: ${unidad}`,
        'Fuente: control CRED registrado',
      ],
    }));
  }

  private resumenRegistro(sub: string, r: RegistroGenerico): string {
    switch (sub) {
      case 'controles': return [r['pesoKg'] && `Peso ${r['pesoKg']} kg`, r['medidaCm'] && `${r['tipoMedida'] === 'talla' ? 'Talla' : 'Longitud'} ${r['medidaCm']} cm`].filter(Boolean).join(' · ') || 'Control registrado';
      case 'hemoglobinas': return `Hb observada ${r['valorObservado']} g/dL`;
      case 'vacunas': return `${r['vacuna']} – ${r['dosis']}`;
      case 'citas': return `${r['tipo']} (${ESTADOS_CITA[r['estado'] as EstadoCita]?.etiqueta ?? r['estado']})`;
      case 'alertas': return `${r['titulo']} (${ESTADOS_ALERTA[r['estado'] as EstadoAlerta]?.etiqueta ?? r['estado']})`;
      case 'desarrollo': return `${r['instrumento']}: ${r['resultado']}`;
      case 'alimentacion': return String(r['tipo'] ?? '');
      case 'suplementacion': return String(r['producto'] ?? '');
      case 'evoluciones': return String(r['servicio'] ?? 'Evolución clínica');
      default: return '';
    }
  }

  textoProc(clave: string): { etiqueta: string; clase: string } {
    const v = this.nino()?.atencionInmediata?.procedimientos?.[clave] ?? 'pendiente';
    return { etiqueta: ESTADOS_PROCEDIMIENTO.find((e) => e.valor === v)?.etiqueta ?? v, clase: v === 'realizado' ? 'ok' : v === 'pendiente' ? 'aviso' : '' };
  }

  // ---------- Citas ----------
  async programarCita() {
    const fecha = deInputFecha(this.nuevaCita.fecha);
    if (!fecha) { this.error.set('Indique la fecha de la cita.'); return; }
    await this.accion(async () => {
      await this.datos.agregarRegistro(this.id(), 'citas', {
        fecha, tipo: this.nuevaCita.tipo, nota: this.nuevaCita.nota.trim(), estado: 'programada',
        ninoCodigo: this.nino()!.codigo, ninoNombre: this.nombre(),
        historial: [{ estado: 'programada', fecha: Timestamp.now(), por: this.auth.perfil()!.uid }],
      });
      this.nuevaCita = { fecha: '', tipo: 'Control CRED', nota: '' };
      await this.recargar('citas');
    }, 'Cita programada.');
  }

  async estadoCita(c: Cita, estado: EstadoCita) {
    await this.accion(async () => {
      await this.datos.actualizarRegistro(this.id(), 'citas', c.id, {
        estado, historial: [...(c.historial ?? []), { estado, fecha: Timestamp.now(), por: this.auth.perfil()!.uid }],
      });
      await this.recargar('citas');
    }, 'Cita actualizada.');
  }

  async reprogramar() {
    const c = this.reprog.cita; const fecha = deInputFecha(this.reprog.fecha);
    if (!c || !fecha) { this.error.set('Indique la nueva fecha.'); return; }
    await this.accion(async () => {
      const uid = this.auth.perfil()!.uid;
      await this.datos.actualizarRegistro(this.id(), 'citas', c.id, {
        estado: 'reprogramada',
        historial: [...(c.historial ?? []), { estado: 'reprogramada', fecha: Timestamp.now(), por: uid, nota: this.reprog.nota }],
      });
      await this.datos.agregarRegistro(this.id(), 'citas', {
        fecha, tipo: c.tipo, estado: 'programada', nota: `Reprogramada desde ${formatoFecha(c.fecha)}. ${this.reprog.nota}`.trim(),
        ninoCodigo: this.nino()!.codigo, ninoNombre: this.nombre(), citaAnteriorId: c.id,
        historial: [{ estado: 'programada', fecha: Timestamp.now(), por: uid }],
      });
      this.reprog = { cita: null, fecha: '', nota: '' };
      await this.recargar('citas');
    }, 'Cita reprogramada.');
  }

  // ---------- Alertas ----------
  async crearAlerta() {
    if (this.nuevaAlerta.titulo.trim().length < 3) { this.error.set('Indique el motivo de la alerta.'); return; }
    await this.accion(async () => {
      await this.datos.agregarRegistro(this.id(), 'alertas', {
        tipo: 'manual', titulo: this.nuevaAlerta.titulo.trim(), detalle: this.nuevaAlerta.detalle.trim(), estado: 'nueva',
        origen: 'manual', servicio: null, ninoCodigo: this.nino()!.codigo,
        historial: [{ estado: 'nueva', fecha: Timestamp.now(), por: this.auth.perfil()!.uid, nota: 'Registrada manualmente.' }],
      });
      this.nuevaAlerta = { titulo: '', detalle: '' };
      await this.recargar('alertas');
    }, 'Alerta registrada.');
  }

  abrirGestion(a: Alerta) {
    this.gestion = { alerta: a, estado: a.estado === 'nueva' ? 'en_revision' : a.estado, servicio: a.servicio ?? '', nota: '', justificacion: '' };
  }

  async guardarGestion() {
    const g = this.gestion; const a = g.alerta;
    if (!a) return;
    if (g.estado === 'derivada' && !g.servicio) { this.error.set('Seleccione el servicio de derivación.'); return; }
    if (g.estado === 'cerrada' && g.justificacion.trim().length < 10) { this.error.set('La justificación de cierre debe tener al menos 10 caracteres.'); return; }
    await this.accion(async () => {
      await this.datos.actualizarRegistro(this.id(), 'alertas', a.id, {
        estado: g.estado, servicio: g.servicio || null,
        ...(g.estado === 'cerrada' ? { justificacionCierre: g.justificacion.trim() } : {}),
        historial: [...a.historial, { estado: g.estado, fecha: Timestamp.now(), por: this.auth.perfil()!.uid, nota: g.nota.trim(), servicio: g.servicio || null }],
      });
      this.gestion = { alerta: null, estado: 'en_revision', servicio: '', nota: '', justificacion: '' };
      await this.recargar('alertas');
    }, 'Alerta actualizada.');
  }

  // ---------- Vinculación familiar ----------
  async vincular() {
    await this.accion(async () => {
      await this.datos.vincularFamiliar({ ninoId: this.id(), email: this.vinc.email.trim(), parentesco: this.vinc.parentesco, verificacion: this.vinc.verificacion.trim() });
      this.vinc = { email: '', parentesco: 'Madre', verificacion: '' };
      this.vinculaciones.set(await this.datos.vinculacionesDeNino(this.id()));
    }, 'Vinculación verificada registrada. La familia ya puede ver la libreta.');
  }

  async revocar(v: Vinculacion) {
    const motivo = prompt('Motivo de la revocación (mínimo 10 caracteres):');
    if (!motivo) return;
    await this.accion(async () => {
      await this.datos.revocarVinculacion(v.id, motivo);
      this.vinculaciones.set(await this.datos.vinculacionesDeNino(this.id()));
    }, 'Vinculación revocada.');
  }

  async actualizarCodigo() {
    await this.accion(async () => {
      const r = await this.datos.actualizarCodigo(this.id(), this.motivoCodigo.trim());
      this.motivoCodigo = '';
      await this.cargar();
      this.mensaje.set(r.cambiado ? `Código actualizado: ${r.codigo}` : 'El código ya coincide con los apellidos registrados.');
    });
  }

  private async accion(fn: () => Promise<void>, ok?: string) {
    this.ocupado.set(true);
    this.error.set(null);
    this.mensaje.set(null);
    try {
      await fn();
      if (ok) this.mensaje.set(ok);
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.ocupado.set(false);
    }
  }

  imprimir() { window.print(); }
}
