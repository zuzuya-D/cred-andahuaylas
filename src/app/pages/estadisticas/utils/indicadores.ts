/**
 * Cálculo de indicadores agregados (funciones puras, con pruebas).
 * Regla: siempre se informan numerador, denominador y fórmula; un conteo no es una prevalencia.
 */

export interface Indicador {
  nombre: string;
  numerador: number;
  denominador: number;
  /** null cuando el denominador es 0 */
  porcentaje: number | null;
  formula: string;
  fuente: string;
}

export function proporcion(nombre: string, numerador: number, denominador: number, formula: string, fuente: string): Indicador {
  return {
    nombre, numerador, denominador, formula, fuente,
    porcentaje: denominador > 0 ? Math.round((numerador / denominador) * 1000) / 10 : null,
  };
}

/** Rango [inicio, fin) de un periodo: 'anio', 'T1'..'T4' o '01'..'12', en hora de Lima. */
export function rangoPeriodo(anio: number, periodo: string): { ini: Date; fin: Date } {
  const d = (a: number, m: number) => new Date(`${a}-${String(m).padStart(2, '0')}-01T00:00:00-05:00`);
  if (periodo === 'anio') return { ini: d(anio, 1), fin: d(anio + 1, 1) };
  if (/^T[1-4]$/.test(periodo)) {
    const t = Number(periodo[1]);
    const mi = (t - 1) * 3 + 1;
    return { ini: d(anio, mi), fin: mi + 3 > 12 ? d(anio + 1, 1) : d(anio, mi + 3) };
  }
  const m = Number(periodo);
  if (m >= 1 && m <= 12) return { ini: d(anio, m), fin: m === 12 ? d(anio + 1, 1) : d(anio, m + 1) };
  throw new Error(`Periodo inválido: ${periodo}`);
}

export function enRango(f: Date | null | undefined, r: { ini: Date; fin: Date }): boolean {
  return !!f && f.getTime() >= r.ini.getTime() && f.getTime() < r.fin.getTime();
}

/** Cuenta por clave conservando un orden dado (las claves sin datos aparecen con 0). */
export function contarPor<T>(items: T[], clave: (x: T) => string | null | undefined, orden?: string[]): { etiqueta: string; valor: number }[] {
  const m = new Map<string, number>();
  for (const k of orden ?? []) m.set(k, 0);
  for (const it of items) {
    const k = clave(it) || 'Sin dato';
    m.set(k, (m.get(k) ?? 0) + 1);
  }
  const res = [...m.entries()].map(([etiqueta, valor]) => ({ etiqueta, valor }));
  return orden ? res : res.sort((a, b) => b.valor - a.valor);
}

/** Grupos de edad en meses cumplidos para reportes (agrupación operativa, no normativa). */
export const GRUPOS_EDAD = [
  { etiqueta: '0–5 meses', min: 0, max: 5 },
  { etiqueta: '6–11 meses', min: 6, max: 11 },
  { etiqueta: '12–23 meses', min: 12, max: 23 },
  { etiqueta: '24–35 meses', min: 24, max: 35 },
  { etiqueta: '36–59 meses', min: 36, max: 59 },
  { etiqueta: '60 meses o más', min: 60, max: Infinity },
];

export function grupoEdad(meses: number | null | undefined): string {
  if (meses === null || meses === undefined || meses < 0) return 'Sin dato';
  return GRUPOS_EDAD.find((g) => meses >= g.min && meses <= g.max)?.etiqueta ?? 'Sin dato';
}

/** CSV con separador ";" y BOM UTF-8 (se abre correctamente en Excel en español). */
export function aCsv(filas: (string | number | null | undefined)[][]): string {
  const esc = (v: string | number | null | undefined) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '﻿' + filas.map((f) => f.map(esc).join(';')).join('\r\n');
}
