import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { fmt, ticksAgradables } from './escala';

export interface DatoBarra { etiqueta: string; valor: number; detalle?: string }

/** Barras verticales de una serie, con tooltip por barra y vista de tabla. */
@Component({
  selector: 'app-grafico-barras',
  templateUrl: './grafico-barras.html',
  styleUrl: './graficos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraficoBarras {
  readonly datos = input.required<DatoBarra[]>();
  readonly titulo = input('');
  readonly unidad = input('Cantidad');
  readonly unidadCorta = input('');
  readonly ejeX = input('Categoría');
  readonly verTabla = signal(false);
  readonly hover = signal(-1);
  readonly W = 640; readonly H = 260;
  readonly M = { t: 16, r: 12, b: 34, l: 44 };
  readonly fmt = fmt;

  readonly geo = computed(() => {
    const d = this.datos();
    const ticks = ticksAgradables(0, Math.max(1, ...d.map((x) => x.valor)), 4, d.every((x) => Number.isInteger(x.valor)));
    const max = ticks[ticks.length - 1];
    const ancho = this.W - this.M.l - this.M.r;
    const paso = ancho / Math.max(1, d.length);
    const y = (v: number) => this.H - this.M.b - (v / max) * (this.H - this.M.t - this.M.b);
    const x = (i: number) => this.M.l + paso * i + paso / 2;
    const bw = Math.min(42, paso * 0.62);
    const barra = (i: number, v: number) => {
      const x0 = x(i) - bw / 2, x1 = x(i) + bw / 2, y0 = this.H - this.M.b, y1 = y(v);
      const r = Math.min(4, (y0 - y1) / 2, bw / 2);
      if (v <= 0) return '';
      return `M${x0},${y0} V${y1 + r} Q${x0},${y1} ${x0 + r},${y1} H${x1 - r} Q${x1},${y1} ${x1},${y1 + r} V${y0} Z`;
    };
    return { ticks, y, x, paso, barra };
  });

  mostrarEtiquetaX(i: number): boolean {
    const n = this.datos().length;
    const cada = Math.ceil(n / 12);
    return i % cada === 0;
  }
}
