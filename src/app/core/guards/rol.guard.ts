import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { Rol } from '../models/models';
import { Sesion } from '../services/sesion';

/**
 * rolGuard – permite la ruta solo a los roles indicados en `data.roles`.
 *
 *   { path: 'estadisticas', data: { roles: ['admin_cred'] }, canActivate: [rolGuard] }
 *
 * Sin sesión → /ingresar. Con un rol no permitido → página de inicio de su rol.
 * La seguridad real está en firestore.rules; este guard solo ordena la navegación.
 */
export const rolGuard: CanActivateFn = async (route) => {
  const sesion = inject(Sesion);
  const router = inject(Router);
  await sesion.listoPromesa;
  const rol = sesion.rol();
  if (!rol) return router.createUrlTree(['/ingresar']);
  const roles = route.data?.['roles'] as Rol[] | undefined;
  if (roles && !roles.includes(rol)) return router.createUrlTree([sesion.rutaInicio()]);
  return true;
};
