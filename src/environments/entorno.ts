// Forma común de los dos entornos (environment.ts y environment.development.ts).
import { Rol } from '../app/core/models/models';

/** Usuario de demostración para el acceso rápido por rol (solo emuladores). */
export interface UsuarioDemo {
  rol: Rol;
  titulo: string;
  descripcion: string;
  email: string;
}

export interface Entorno {
  production: boolean;
  /** true = conecta con los emuladores locales de Firebase. */
  usarEmuladores: boolean;
  region: string;
  appCheckSiteKey: string;
  firebase: {
    apiKey: string;
    authDomain: string;
    projectId: string;
    storageBucket: string;
    messagingSenderId: string;
    appId: string;
    measurementId?: string;
  };
  /**
   * Acceso rápido del DEMO: botones por rol en la pantalla de ingreso.
   * Debe ser null en producción: allí se inicia sesión con correo y contraseña.
   */
  demo: { clave: string; usuarios: UsuarioDemo[] } | null;
}
