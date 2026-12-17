import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sesion } from '../services/sesion';

/**
 * invitadoGuard – solo para usuarios SIN sesión (pantalla de ingreso).
 * Si ya hay sesión, redirige a la página de inicio de su rol.
 */
export const invitadoGuard: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  await sesion.listoPromesa;
  return sesion.rol() ? router.createUrlTree([sesion.rutaInicio()]) : true;
};
