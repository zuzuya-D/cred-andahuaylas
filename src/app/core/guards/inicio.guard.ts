import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sesion } from '../services/sesion';

/**
 * inicioGuard – para la ruta raíz "/": envía a cada usuario a su página
 * de inicio según el rol (panel, portal familiar) o a /ingresar sin sesión.
 */
export const inicioGuard: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  await sesion.listoPromesa;
  return router.createUrlTree([sesion.rol() ? sesion.rutaInicio() : '/ingresar']);
};
