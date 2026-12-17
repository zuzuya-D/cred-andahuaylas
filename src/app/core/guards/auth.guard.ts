import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Sesion } from '../services/sesion';

/**
 * authGuard – exige una sesión iniciada con un rol válido.
 * Sin sesión, redirige a /ingresar.
 *
 * Nota: inject() solo es válido antes del primer await.
 */
export const authGuard: CanActivateFn = async () => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  await sesion.listoPromesa;
  return sesion.rol() ? true : router.createUrlTree(['/ingresar']);
};
