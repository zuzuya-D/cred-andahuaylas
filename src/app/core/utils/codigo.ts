/**
 * Código visible del niño: APELLIDO_MADRE-APELLIDO_PADRE-AAAAMMDD-NNNN
 *
 * - AAAAMMDD: fecha de nacimiento (zona horaria America/Lima).
 * - NNNN: correlativo por fecha, asignado en una transacción de Firestore
 *   (contadores/codigo-AAAAMMDD). Como el correlativo es único por fecha,
 *   el código completo nunca se repite aunque coincidan los apellidos.
 * - Si el padre no está registrado se usa el marcador temporal "NR" (no registrado).
 * - El ID interno del documento es aleatorio y no cambia nunca.
 */

export const MARCADOR_PADRE_NO_REGISTRADO = 'NR';
export const MARCADOR_MADRE_EXCEPCION = 'SM';

/** Mayúsculas, sin tildes ni diéresis, Ñ→N, solo A-Z. Usa el primer apellido. */
export function normalizarApellido(apellido: string | null | undefined): string {
  if (!apellido) return '';
  const primero = apellido.trim().split(/\s+/)[0] ?? '';
  return primero
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '');
}

/** Fecha AAAAMMDD en hora de Lima (UTC-5, sin horario de verano). */
export function fechaClave(fecha: Date): string {
  const partes = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Lima',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(fecha);
  const v = (t: string) => partes.find((p) => p.type === t)?.value ?? '';
  return `${v('year')}${v('month')}${v('day')}`;
}

export function construirPrefijo(apellidoMadre: string | null | undefined, apellidoPadre: string | null | undefined): string {
  const m = normalizarApellido(apellidoMadre) || MARCADOR_MADRE_EXCEPCION;
  const p = normalizarApellido(apellidoPadre) || MARCADOR_PADRE_NO_REGISTRADO;
  return `${m}-${p}`;
}

export function formatearCodigo(prefijo: string, fecha: string, secuencia: number): string {
  if (!Number.isInteger(secuencia) || secuencia < 1) {
    throw new Error('La secuencia debe ser un entero positivo');
  }
  return `${prefijo}-${fecha}-${String(secuencia).padStart(4, '0')}`;
}
