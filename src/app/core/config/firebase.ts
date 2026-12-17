import { deleteApp, initializeApp } from 'firebase/app';
import { initializeAppCheck, ReCaptchaEnterpriseProvider } from 'firebase/app-check';
import {
  browserPopupRedirectResolver, browserSessionPersistence, connectAuthEmulator, createUserWithEmailAndPassword,
  inMemoryPersistence, initializeAuth, signOut, updateProfile,
} from 'firebase/auth';
import { connectFirestoreEmulator, initializeFirestore } from 'firebase/firestore';
import { environment } from '../../../environments/environment';

if (!environment.usarEmuladores && environment.firebase.apiKey.startsWith('PEGUE_AQUI')) {
  console.error(
    'CRED ANDAHUAYLAS: falta configurar Firebase. Pegue las claves de su proyecto en ' +
    'src/environments/firebase.config.ts y vuelva a compilar (npm run build).',
  );
}

export const firebaseApp = initializeApp(environment.firebase);

if (environment.appCheckSiteKey) {
  initializeAppCheck(firebaseApp, {
    provider: new ReCaptchaEnterpriseProvider(environment.appCheckSiteKey),
    isTokenAutoRefreshEnabled: true,
  });
}

// La sesión dura mientras la pestaña/navegador esté abierto (equipos compartidos).
export const auth = initializeAuth(firebaseApp, {
  persistence: browserSessionPersistence,
  popupRedirectResolver: browserPopupRedirectResolver,
});
auth.languageCode = 'es';

export const db = initializeFirestore(firebaseApp, { ignoreUndefinedProperties: true });

if (environment.usarEmuladores) {
  connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
  connectFirestoreEmulator(db, '127.0.0.1', 8080);
}

/**
 * Crea una cuenta de Authentication sin cerrar la sesión del administrador
 * (plan gratuito: no hay Cloud Functions). Usa una instancia secundaria y temporal
 * de Firebase, en memoria, que se elimina al terminar.
 * El rol NO se asigna aquí: lo guarda el administrador en usuarios/{uid} y lo validan las reglas.
 */
export async function crearCuentaAuth(email: string, password: string, nombre: string): Promise<string> {
  const app = initializeApp(environment.firebase, `alta-usuario-${Date.now()}`);
  const authSecundaria = initializeAuth(app, { persistence: inMemoryPersistence });
  if (environment.usarEmuladores) connectAuthEmulator(authSecundaria, 'http://127.0.0.1:9099', { disableWarnings: true });
  try {
    const cred = await createUserWithEmailAndPassword(authSecundaria, email, password);
    await updateProfile(cred.user, { displayName: nombre });
    return cred.user.uid;
  } finally {
    await signOut(authSecundaria).catch(() => undefined);
    await deleteApp(app).catch(() => undefined);
  }
}
