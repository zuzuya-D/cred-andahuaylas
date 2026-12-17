import { Signal } from '@angular/core';
import { Rol } from '../models/models';

/**
 * Contrato mínimo de la sesión que usan los guards.
 * En la aplicación lo cumple AuthService (ver app.config.ts); en las pruebas,
 * un objeto simulado. Así los guards no dependen directamente de Firebase.
 */
export abstract class Sesion {
  /** Rol del usuario autenticado, o null sin sesión. */
  abstract readonly rol: Signal<Rol | null>;
  /** Se resuelve cuando Firebase terminó de restaurar la sesión. */
  abstract readonly listoPromesa: Promise<void>;
  /** Página de inicio según el rol. */
  abstract rutaInicio(): string;
}
