// =====================================================================
//  🔑 CLAVES DE FIREBASE – ÚNICO ARCHIVO QUE DEBE EDITAR
// ---------------------------------------------------------------------
//  Proyecto: credenfermeria-aa94b
//  Origen: Consola Firebase > ⚙ Configuración del proyecto > General >
//          "Tus apps" > App web > Configuración del SDK.
//
//  · Solo se usa al compilar para producción (`npm run build`).
//    El demo local (`npm run app`) usa los emuladores y NO usa esto.
//  · La apiKey web de Firebase identifica al proyecto; la protección de
//    los datos está en firestore.rules y en las Cloud Functions.
// =====================================================================

export const firebaseConfig = {
  apiKey: 'AIzaSyDb_lNP7GsBqKxnUXbTPRz1O0-K5dC6Ayc',
  authDomain: 'credenfermeria-aa94b.firebaseapp.com',
  projectId: 'credenfermeria-aa94b',
  storageBucket: 'credenfermeria-aa94b.firebasestorage.app',
  messagingSenderId: '343176557943',
  appId: '1:343176557943:web:bb1cc47f6c098213091d72',
  // Google Analytics NO se activa: el sistema maneja datos de salud de menores.
  measurementId: 'G-L6Q1BXBSCQ',
};

/** Clave del sitio reCAPTCHA Enterprise para App Check (opcional; déjela vacía al inicio). */
export const appCheckSiteKey = '';

/** Región de las Cloud Functions (debe coincidir con functions/src/index.ts). */
export const regionFunciones = 'southamerica-east1';
