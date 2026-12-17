import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { fmt, ticksAgradables } from './escala';

export interface PuntoLinea { fecha: Date; valor: number; lineas: string[] }

/** Línea temporal de una serie (peso, talla, hemoglobina) con cruz y tooltip. */
@Component({
  selector: 'app-grafico-linea',
  templateUrl: './grafico-linea.html',
  styleUrl: './graficos.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class GraficoLinea {
  readonly puntos = input.required<PuntoLinea[]>();
  readonly titulo = input('');
  readonly unidad = input('');
  readonly unidadCorta = input('');
  readonly verTabla = signal(false);
  readonly hover = signal(-1);
  readonly W = 640; readonly H = 260;
  readonly M = { t: 16, r: 18, b: 34, l: 48 };
  readonly fmt = fmt;

  readonly geo = computed(() => {
    const ps = [...this.puntos()].sort((a, b) => a.fecha.getTime() - b.fecha.getTime());
    const vals = ps.map((p) => p.valor);
    const lo = Math.min(...vals), hi = Math.max(...vals);
    const margen = (hi - lo) * 0.15 || Math.max(1, hi * 0.1);
    const ticks = ticksAgradables(Math.max(0, lo - margen), hi + margen, 4);
    const yMin = ticks[0], yMax = ticks[ticks.length - 1];
    const t0 = ps[0]?.fecha.getTime() ?? 0;
    const t1 = ps[ps.length - 1]?.fecha.getTime() ?? 1;
    const rango = t1 - t0 || 1;
    const ancho = this.W - this.M.l - this.M.r;
    const x = (t: number) => ps.length === 1 ? this.M.l + ancho / 2 : this.M.l + ((t - t0) / rango) * ancho;
    const y = (v: number) => this.H - this.M.b - ((v - yMin) / (yMax - yMin)) * (this.H - this.M.t - this.M.b);
    const px = ps.map((p) => ({ x: x(p.fecha.getTime()), y: y(p.valor) }));
    const camino = px.map((p, i) => `${i ? 'L' : 'M'}${p.x},${p.y}`).join(' ');
    const fFecha = new Intl.DateTimeFormat('es-PE', { month: 'short', year: '2-digit', timeZone: 'America/Lima' });
    const nEt = Math.min(ps.length, 6);
    const etiquetasX = Array.from({ length: nEt }, (_, i) => {
      const t = nEt === 1 ? t0 : t0 + (rango * i) / (nEt - 1);
      return { x: x(t), texto: fFecha.format(new Date(t)) };
    });
    return { ticks, y, px, ps, camino, etiquetasX };
  });

  mover(ev: MouseEvent) {
    const svg = (ev.currentTarget as HTMLElement).querySelector('svg');
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    const xv = ((ev.clientX - r.left) / r.width) * this.W;
    const px = this.geo().px;
    let mejor = -1, dist = Infinity;
    px.forEach((p, i) => { const d = Math.abs(p.x - xv); if (d < dist) { dist = d; mejor = i; } });
    this.hover.set(mejor);
  }
}
