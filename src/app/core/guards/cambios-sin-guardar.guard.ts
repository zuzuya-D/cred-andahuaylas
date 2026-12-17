import { CanDeactivateFn } from '@angular/router';

/** Componentes con formularios que pueden tener cambios sin guardar. */
export interface ConCambiosSinGuardar {
  tieneCambiosSinGuardar(): boolean;
}

/**
 * cambiosSinGuardarGuard – pide confirmación antes de salir de una pantalla
 * con datos no guardados (p. ej., el registro del recién nacido).
 */
export const cambiosSinGuardarGuard: CanDeactivateFn<ConCambiosSinGuardar> = (componente) =>
  !componente?.tieneCambiosSinGuardar?.() ||
  confirm('Hay cambios sin guardar en este registro. ¿Desea salir de todos modos? Los cambios se perderán.');
