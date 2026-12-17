import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Timestamp } from 'firebase/firestore';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aDate, edadExacta, MESES_CORTOS } from '../../core/utils/fechas';
import { Cita, Nino, RegistroGenerico } from '../../core/models/models';
import { DatoBarra, GraficoBarras } from '../../shared/components/graficos/grafico-barras';
import { Icono } from '../../shared/components/icono/icono';
import { aCsv, contarPor, enRango, GRUPOS_EDAD, grupoEdad, Indicador, proporcion, rangoPeriodo } from './utils/indicadores';

const FUENTE = 'Registros del sistema CRED ANDAHUAYLAS';

@Component({
  selector: 'app-estadisticas',
  imports: [FormsModule, GraficoBarras, Icono],
  templateUrl: './estadisticas.html',
  styleUrl: './estadisticas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Estadisticas {
  private datos = inject(DatosService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly ninosTodos = signal<Nino[]>([]);
  readonly controlesTodos = signal<RegistroGenerico[]>([]);
  readonly hbTodas = signal<RegistroGenerico[]>([]);
  readonly citasTodas = signal<Cita[]>([]);

  // Filtros
  readonly anio = signal(new Date().getFullYear());
  readonly periodo = signal('anio');
  readonly comunidad = signal('');
  readonly distrito = signal('');
  readonly sexo = signal('');
  readonly generado = new Date();

  readonly MESES = MESES_CORTOS;
  readonly anios = computed(() => {
    const s = new Set<number>([new Date().getFullYear()]);
    for (const n of this.ninosTodos()) { const d = aDate(n.nacimiento.fechaHora); if (d) s.add(d.getFullYear()); }
    return [...s].sort((a, b) => b - a);
  });
  readonly comunidades = computed(() => [...new Set(this.ninosTodos().map((n) => n.residencia.comunidad).filter(Boolean))].sort() as string[]);
  readonly distritos = computed(() => [...new Set(this.ninosTodos().map((n) => n.residencia.distrito).filter(Boolean))].sort() as string[]);

  readonly rango = computed(() => rangoPeriodo(this.anio(), this.periodo()));
  readonly textoPeriodo = computed(() => {
    const p = this.periodo();
    const base = p === 'anio' ? `Año ${this.anio()}` : p.startsWith('T') ? `Trimestre ${p[1]} de ${this.anio()}` : `${MESES_CORTOS[Number(p) - 1]} ${this.anio()}`;
    const f = [this.comunidad() && `Comunidad: ${this.comunidad()}`, this.distrito() && `Distrito: ${this.distrito()}`,
      this.sexo() && `Sexo: ${this.sexo() === 'F' ? 'femenino' : 'masculino'}`].filter(Boolean);
    return [base, ...f].join(' · ');
  });

  /** Niños confirmados que cumplen los filtros de comunidad, distrito y sexo. */
  readonly ninos = computed(() => this.ninosTodos().filter((n) =>
    n.estado === 'confirmado'
    && (!this.comunidad() || n.residencia.comunidad === this.comunidad())
    && (!this.distrito() || n.residencia.distrito === this.distrito())
    && (!this.sexo() || n.identificacion.sexo === this.sexo())));
  private mapa = computed(() => new Map(this.ninos().map((n) => [n.id, n])));
  private delPeriodo<T extends { ninoId: string }>(lista: T[], fecha: (x: T) => Date | null) {
    const r = this.rango(); const m = this.mapa();
    return lista.filter((x) => m.has(x.ninoId) && enRango(fecha(x), r));
  }

  // ---------- Nacimientos ----------
  readonly nacidos = computed(() => this.ninos().filter((n) => enRango(aDate(n.nacimiento.fechaHora), this.rango())));
  readonly nacidosPorMes = computed<DatoBarra[]>(() => {
    const a = this.anio();
    return MESES_CORTOS.map((m, i) => ({
      etiqueta: m,
      valor: this.ninos().filter((n) => { const d = aDate(n.nacimiento.fechaHora); return enRango(d, rangoPeriodo(a, String(i + 1).padStart(2, '0'))); }).length,
    }));
  });
  readonly nacidosPorComunidad = computed<DatoBarra[]>(() => contarPor(this.nacidos(), (n) => n.residencia.comunidad).slice(0, 12));
  readonly indBajoPeso = computed<Indicador>(() => {
    const conPeso = this.nacidos().filter((n) => typeof n.antecedentes.pesoNacerG === 'number');
    return proporcion('Bajo peso al nacer', conPeso.filter((n) => n.antecedentes.pesoNacerG! < 2500).length, conPeso.length,
      'Nacidos con peso < 2500 g ÷ nacidos con peso registrado × 100 (definición OMS)', FUENTE);
  });
  readonly indPrematuridad = computed<Indicador>(() => {
    const conEg = this.nacidos().filter((n) => typeof n.antecedentes.edadGestacionalSem === 'number');
    return proporcion('Nacimiento prematuro', conEg.filter((n) => n.antecedentes.edadGestacionalSem! < 37).length, conEg.length,
      'Nacidos con EG < 37 semanas ÷ nacidos con EG registrada × 100 (definición OMS)', FUENTE);
  });

  // ---------- Cobertura y seguimiento ----------
  readonly controles = computed(() => this.delPeriodo(this.controlesTodos() as (RegistroGenerico & { ninoId: string })[], (c) => aDate(c['fecha'] as Timestamp)));
  readonly controlesPorMes = computed<DatoBarra[]>(() => {
    const m = this.mapa(); const a = this.anio();
    return MESES_CORTOS.map((mes, i) => ({ etiqueta: mes, valor: this.controlesTodos().filter((c) =>
      m.has(c.ninoId) && enRango(aDate(c['fecha'] as Timestamp), rangoPeriodo(a, String(i + 1).padStart(2, '0')))).length }));
  });
  readonly citas = computed(() => this.delPeriodo(this.citasTodas(), (c) => aDate(c.fecha)));
  readonly indAsistencia = computed<Indicador>(() => {
    const ahora = Date.now();
    const vencidas = this.citas().filter((c) => c.fecha.toMillis() < ahora && c.estado !== 'cancelada' && c.estado !== 'reprogramada');
    return proporcion('Citas atendidas', vencidas.filter((c) => c.estado === 'atendida').length, vencidas.length,
      'Citas atendidas ÷ citas con fecha cumplida (sin canceladas ni reprogramadas) × 100', FUENTE);
  });
  readonly indConControl = computed<Indicador>(() => {
    const conControl = new Set(this.controles().map((c) => c.ninoId));
    const menores5 = this.ninos().filter((n) => (edadExacta(aDate(n.nacimiento.fechaHora)!, this.rango().fin)?.mesesTotales ?? 99) < 60);
    return proporcion('Niños menores de 5 años con al menos un control en el periodo', menores5.filter((n) => conControl.has(n.id)).length, menores5.length,
      'Niños < 60 meses con ≥ 1 control registrado en el periodo ÷ niños < 60 meses registrados × 100 (indicador operativo, no es el indicador oficial de cobertura)', FUENTE);
  });
  readonly estadosCitas = computed<DatoBarra[]>(() => {
    const et: Record<string, string> = { programada: 'Programada', atendida: 'Atendida', no_asistio: 'No asistió', reprogramada: 'Reprogramada', cancelada: 'Cancelada' };
    return contarPor(this.citas(), (c) => et[c.estado], Object.values(et));
  });

  // ---------- Hemoglobina ----------
  readonly hb = computed(() => this.delPeriodo(this.hbTodas() as (RegistroGenerico & { ninoId: string })[], (h) => aDate(h['fecha'] as Timestamp)));
  readonly ninosEvaluadosHb = computed(() => new Set(this.hb().map((h) => h.ninoId)).size);
  readonly hbPorGrupo = computed<DatoBarra[]>(() => {
    const m = this.mapa();
    return contarPor(this.hb(), (h) => {
      const n = m.get(h.ninoId); const f = aDate(h['fecha'] as Timestamp);
      return n && f ? grupoEdad(edadExacta(aDate(n.nacimiento.fechaHora)!, f)?.mesesTotales) : null;
    }, GRUPOS_EDAD.map((g) => g.etiqueta));
  });
  readonly hbPorComunidad = computed<DatoBarra[]>(() => {
    const m = this.mapa();
    return contarPor(this.hb(), (h) => m.get(h.ninoId)?.residencia.comunidad).slice(0, 12);
  });
  readonly hbPorMes = computed<DatoBarra[]>(() => {
    const m = this.mapa(); const a = this.anio();
    return MESES_CORTOS.map((mes, i) => ({ etiqueta: mes, valor: this.hbTodas().filter((h) =>
      m.has(h['ninoId'] as string) && enRango(aDate(h['fecha'] as Timestamp), rangoPeriodo(a, String(i + 1).padStart(2, '0')))).length }));
  });

  // ---------- Crecimiento ----------
  readonly medidas = computed(() => ({
    peso: this.controles().filter((c) => typeof c['pesoKg'] === 'number').length,
    longitud: this.controles().filter((c) => typeof c['medidaCm'] === 'number').length,
    pc: this.controles().filter((c) => typeof c['perimetroCefalicoCm'] === 'number').length,
  }));

  // ---------- Demografía ----------
  readonly porGrupoEdad = computed<DatoBarra[]>(() =>
    contarPor(this.ninos(), (n) => grupoEdad(edadExacta(aDate(n.nacimiento.fechaHora)!, new Date())?.mesesTotales), GRUPOS_EDAD.map((g) => g.etiqueta)));
  readonly porSexo = computed<DatoBarra[]>(() => contarPor(this.ninos(), (n) => (n.identificacion.sexo === 'F' ? 'Femenino' : n.identificacion.sexo === 'M' ? 'Masculino' : null), ['Femenino', 'Masculino']));
  readonly porComunidad = computed<DatoBarra[]>(() => contarPor(this.ninos(), (n) => n.residencia.comunidad).slice(0, 12));
  readonly acumulado = computed<DatoBarra[]>(() => {
    const a = this.anio();
    return MESES_CORTOS.map((mes, i) => {
      const fin = rangoPeriodo(a, String(i + 1).padStart(2, '0')).fin.getTime();
      return { etiqueta: mes, valor: this.ninos().filter((n) => (aDate(n.nacimiento.fechaHora)?.getTime() ?? Infinity) < fin).length };
    });
  });

  readonly indicadores = computed<Indicador[]>(() => [this.indBajoPeso(), this.indPrematuridad(), this.indConControl(), this.indAsistencia()]);

  constructor() { this.cargar(); }

  async cargar() {
    this.cargando.set(true);
    try {
      const [n, c, h, ci] = await Promise.all([
        this.datos.listarNinos(5000),
        this.datos.listarGrupo<RegistroGenerico>('controles'),
        this.datos.listarGrupo<RegistroGenerico>('hemoglobinas'),
        this.datos.listarGrupo<Cita>('citas'),
      ]);
      this.ninosTodos.set(n); this.controlesTodos.set(c); this.hbTodas.set(h); this.citasTodas.set(ci);
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  limpiar() { this.periodo.set('anio'); this.comunidad.set(''); this.distrito.set(''); this.sexo.set(''); }

  // ---------- Exportación (solo datos agregados) ----------
  private tablas(): { hoja: string; filas: (string | number | null)[][] }[] {
    const enc = [['CRED ANDAHUAYLAS – Estadísticas y reportes'], ['Periodo y filtros', this.textoPeriodo()],
      ['Generado', new Date().toLocaleString('es-PE')], ['Fuente', FUENTE], []];
    const serie = (t: string, d: DatoBarra[], col = 'Cantidad') => [[t], ['Categoría', col], ...d.map((x) => [x.etiqueta, x.valor]), []];
    return [
      { hoja: 'Indicadores', filas: [...enc, ['Indicador', 'Numerador', 'Denominador', 'Porcentaje (%)', 'Fórmula', 'Fuente'],
        ...this.indicadores().map((i) => [i.nombre, i.numerador, i.denominador, i.porcentaje, i.formula, i.fuente])] },
      { hoja: 'Nacimientos', filas: [...enc, ...serie(`Nacimientos por mes ${this.anio()}`, this.nacidosPorMes()), ...serie('Nacimientos por comunidad', this.nacidosPorComunidad())] },
      { hoja: 'Seguimiento', filas: [...enc, ...serie(`Controles por mes ${this.anio()}`, this.controlesPorMes()), ...serie('Citas por estado', this.estadosCitas())] },
      { hoja: 'Hemoglobina', filas: [...enc, ['Resultados registrados', this.hb().length], ['Niños evaluados', this.ninosEvaluadosHb()], [],
        ...serie('Resultados por grupo de edad', this.hbPorGrupo()), ...serie('Resultados por comunidad', this.hbPorComunidad()),
        ['Clasificación de anemia: pendiente de validación normativa (NTS N.º 213-MINSA/DGIESP-2024)']] },
      { hoja: 'Demografia', filas: [...enc, ...serie('Población registrada por grupo de edad', this.porGrupoEdad()), ...serie('Por sexo', this.porSexo()), ...serie('Por comunidad', this.porComunidad())] },
    ];
  }

  private descargar(blob: Blob, nombre: string) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = nombre; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  private nombreArchivo(ext: string) {
    return `reporte-cred-${this.anio()}-${this.periodo()}.${ext}`;
  }

  exportarCsv() {
    const filas = this.tablas().flatMap((t) => [[`== ${t.hoja} ==`], ...t.filas, []]);
    this.descargar(new Blob([aCsv(filas)], { type: 'text/csv;charset=utf-8' }), this.nombreArchivo('csv'));
  }

  async exportarExcel() {
    const { default: writeXlsxFile } = await import('write-excel-file');
    const t = this.tablas();
    const hojas = t.map((x) => x.filas.map((f) => f.map((v) => (v === null || v === undefined ? null : { value: v as string | number }))));
    await writeXlsxFile(hojas, { sheets: t.map((x) => x.hoja), fileName: this.nombreArchivo('xlsx') });
  }

  imprimir() { window.print(); }
}
