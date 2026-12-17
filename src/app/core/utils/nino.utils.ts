import { Nino } from '../models/models';

/** Nombre completo del niño o niña para mostrar en pantallas y reportes. */
export function nombreCompleto(n: Pick<Nino, 'identificacion'>): string {
  const i = n.identificacion ?? {};
  return [i.nombres, i.apellidoPaterno, i.apellidoMaterno].filter(Boolean).join(' ') || 'Sin nombre registrado';
}
