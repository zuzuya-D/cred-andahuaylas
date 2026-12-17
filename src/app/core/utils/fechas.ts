import { Timestamp } from 'firebase/firestore';

/** Utilidades de fechas en hora de Perú (America/Lima, UTC-5 sin horario de verano). */
export const ZONA = 'America/Lima';
const DIA_MS = 86_400_000;

export function aDate(v: Timestamp | Date | null | undefined): Date | null {
  if (!v) return null;
  return v instanceof Date ? v : v.toDate();
}

/** 'AAAA-MM-DD' de una fecha, en hora de Lima. */
export function aInputFecha(v: Timestamp | Date | null | undefined): string {
  const d = aDate(v);
  if (!d) return '';
  return new Intl.DateTimeFormat('en-CA', { timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
}

/** 'AAAA-MM-DDTHH:mm' en hora de Lima. */
export function aInputFechaHora(v: Timestamp | Date | null | undefined): string {
  const d = aDate(v);
  if (!d) return '';
  const p = new Intl.DateTimeFormat('en-CA', {
    timeZone: ZONA, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  }).formatToParts(d);
  const g = (t: string) => p.find((x) => x.type === t)?.value ?? '';
  return `${g('year')}-${g('month')}-${g('day')}T${g('hour')}:${g('minute')}`;
}

/** Fecha sin hora → mediodía de Lima, para evitar desplazamientos de día. */
export function deInputFecha(s: string): Timestamp | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(s)) return null;
  return Timestamp.fromDate(new Date(`${s}T12:00:00-05:00`));
}

export function deInputFechaHora(s: string): Timestamp | null {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(s)) return null;
  return Timestamp.fromDate(new Date(`${s}:00-05:00`));
}

export function formatoFecha(v: Timestamp | Date | null | undefined): string {
  const d = aDate(v);
  return d ? new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric' }).format(d) : '—';
}

export function formatoFechaHora(v: Timestamp | Date | null | undefined): string {
  const d = aDate(v);
  return d
    ? new Intl.DateTimeFormat('es-PE', { timeZone: ZONA, day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(d)
    : '—';
}

/** Partes de calendario (año, mes 1-12, día) en Lima. */
function partes(d: Date): { a: number; m: number; d: number } {
  const [a, m, dd] = aInputFecha(d).split('-').map(Number);
  return { a, m, d: dd };
}

export interface Edad {
  diasTotales: number;
  anios: number;
  meses: number; // meses restantes tras los años
  dias: number; // días restantes tras los meses
  mesesTotales: number;
  texto: string;
}

/**
 * Edad cronológica exacta por calendario (años, meses y días cumplidos).
 * Ejemplo: nacido 2026-01-31, a 2026-03-01 → 1 mes y 1 día.
 */
export function edadExacta(nacimiento: Date, referencia: Date): Edad | null {
  if (referencia.getTime() < nacimiento.getTime() - DIA_MS) return null;
  const n = partes(nacimiento);
  const r = partes(referencia);
  let meses = (r.a - n.a) * 12 + (r.m - n.m);
  if (r.d < n.d) meses -= 1;
  if (meses < 0) return null;
  // Fecha ancla = nacimiento + meses cumplidos (si el día no existe, último día del mes).
  const anclaA = n.a + Math.floor((n.m - 1 + meses) / 12);
  const anclaM = ((n.m - 1 + meses) % 12) + 1;
  const diasMes = new Date(Date.UTC(anclaA, anclaM, 0)).getUTCDate();
  const utcAncla = Date.UTC(anclaA, anclaM - 1, Math.min(n.d, diasMes));
  const utcN = Date.UTC(n.a, n.m - 1, n.d);
  const utcR = Date.UTC(r.a, r.m - 1, r.d);
  const dias = Math.round((utcR - utcAncla) / DIA_MS);
  const diasTotales = Math.round((utcR - utcN) / DIA_MS);
  const anios = Math.floor(meses / 12);
  const resto = meses % 12;
  return { diasTotales, anios, meses: resto, dias, mesesTotales: meses, texto: textoEdad(anios, resto, dias) };
}

function textoEdad(a: number, m: number, d: number): string {
  const t: string[] = [];
  if (a) t.push(`${a} ${a === 1 ? 'año' : 'años'}`);
  if (m) t.push(`${m} ${m === 1 ? 'mes' : 'meses'}`);
  if (d || !t.length) t.push(`${d} ${d === 1 ? 'día' : 'días'}`);
  return t.join(', ');
}

/**
 * Edad corregida por prematuridad: edad cronológica − (40 − EG) semanas.
 * Solo se calcula si EG < 37 semanas. El límite de edad hasta el cual se aplica
 * debe validarse con la NTS N.º 238-MINSA/DGIESP-2025 (PENDIENTES_VALIDACION_ENFERMERIA.md).
 */
export function edadCorregidaDias(nacimiento: Date, referencia: Date, egSemanas: number, egDias = 0): number | null {
  if (!(egSemanas > 0) || egSemanas >= 37) return null;
  const cron = edadExacta(nacimiento, referencia);
  if (!cron) return null;
  const descuento = (40 * 7) - (egSemanas * 7 + egDias);
  return cron.diasTotales - descuento;
}

export function mesClave(d: Date): string {
  return aInputFecha(d).slice(0, 7);
}

export const MESES_CORTOS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Set', 'Oct', 'Nov', 'Dic'];
