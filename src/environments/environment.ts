// =====================================================================
//  ENTORNO DE PRODUCCIÓN (lo usa `npm run build`)
//  No edite este archivo: las claves van en ./firebase.config.ts
//  Inicio de sesión normal con correo y contraseña (sin acceso demo).
// =====================================================================
import { Entorno } from './entorno';
import { appCheckSiteKey, firebaseConfig, regionFunciones } from './firebase.config';

export const environment: Entorno = {
  production: true,
  usarEmuladores: false,
  region: regionFunciones,
  appCheckSiteKey,
  firebase: firebaseConfig,
  demo: null,
};
