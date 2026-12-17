// =====================================================================
//  ENTORNO DEMO LOCAL (lo usa `npm run app` / `ng serve`)
// ---------------------------------------------------------------------
//  Se conecta a los emuladores de Firebase de su computadora.
//  El proyecto "demo-cred-andahuaylas" NO existe en la nube: estos
//  valores son ficticios y no necesitan cambiarse.
//
//  `demo` activa el acceso rápido por rol en la pantalla de ingreso.
//  Estas cuentas las crea `npm run seed` SOLO en el emulador; este
//  archivo no se incluye en la compilación de producción.
// =====================================================================
import { Entorno } from './entorno';

export const environment: Entorno = {
  production: false,
  usarEmuladores: true,
  region: 'southamerica-east1',
  appCheckSiteKey: '',
  firebase: {
    apiKey: 'demo-api-key',
    authDomain: 'demo-cred-andahuaylas.firebaseapp.com',
    projectId: 'demo-cred-andahuaylas',
    storageBucket: 'demo-cred-andahuaylas.appspot.com',
    messagingSenderId: '000000000000',
    appId: '1:000000000000:web:demo',
  },
  demo: {
    clave: 'CredDemo2026!',
    usuarios: [
      { rol: 'enfermera', titulo: 'Enfermera', descripcion: 'Registro de recién nacidos, libreta, controles y agenda', email: 'enfermera@demo.cred' },
      { rol: 'admin_cred', titulo: 'Administrador CRED', descripcion: 'Todo lo clínico, estadísticas, usuarios y auditoría', email: 'admin@demo.cred' },
      { rol: 'familia', titulo: 'Madre / Padre', descripcion: 'Portal familiar con la libreta del niño vinculado', email: 'familia@demo.cred' },
      { rol: 'superadmin', titulo: 'Superadministrador', descripcion: 'Establecimientos y usuarios, sin datos clínicos', email: 'superadmin@demo.cred' },
    ],
  },
};
