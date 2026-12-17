import { Injectable, computed, signal } from '@angular/core';
import { Router } from '@angular/router';
import { onAuthStateChanged, sendPasswordResetEmail, signInWithEmailAndPassword, signOut, User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../config/firebase';
import { Perfil, Rol } from '../models/models';
import { Sesion } from './sesion';

/** Minutos de inactividad antes de cerrar la sesión automáticamente. */
const MINUTOS_INACTIVIDAD = 30;

@Injectable({ providedIn: 'root' })
export class AuthService implements Sesion {
  readonly perfil = signal<Perfil | null>(null);
  readonly listo = signal(false);
  readonly errorPerfil = signal<string | null>(null);
  readonly rol = computed(() => this.perfil()?.rol ?? null);
  readonly esPersonal = computed(() => ['admin_cred', 'enfermera'].includes(this.rol() ?? ''));

  private temporizador?: ReturnType<typeof setTimeout>;
  private resolverListo!: () => void;
  readonly listoPromesa = new Promise<void>((r) => (this.resolverListo = r));

  constructor(private router: Router) {
    onAuthStateChanged(auth, async (u) => {
      await this.cargarPerfil(u);
      this.listo.set(true);
      this.resolverListo();
    });
    for (const ev of ['click', 'keydown', 'pointermove', 'touchstart']) {
      window.addEventListener(ev, () => this.reiniciarInactividad(), { passive: true });
    }
  }

  private async cargarPerfil(u: User | null) {
    this.errorPerfil.set(null);
    if (!u) {
      this.perfil.set(null);
      return;
    }
    // El rol vive en usuarios/{uid} (plan gratuito, sin Cloud Functions ni custom claims).
    // Las reglas de Firestore lo leen en cada solicitud: este dato solo adapta la interfaz.
    let datos: Record<string, unknown>;
    try {
      const ref = doc(db, 'usuarios', u.uid);
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        // Cuenta creada fuera de la app (p. ej., consola de Firebase): aparece como pendiente.
        await setDoc(ref, {
          nombre: u.displayName || u.email || 'Sin nombre', email: u.email ?? '', rol: null, cargo: '',
          establecimientoId: null, activo: false, estado: 'pendiente', origen: 'autorregistro',
          creadoPor: u.uid, creadoEn: serverTimestamp(),
        });
        return this.rechazar('Su cuenta quedó registrada y está pendiente de que el Superadministrador le asigne un rol.');
      }
      datos = snap.data();
    } catch {
      return this.rechazar('No se pudo leer su perfil de usuario. Verifique su conexión e inténtelo nuevamente.');
    }
    const rol = datos['rol'] as Rol | null;
    if (!rol) return this.rechazar('Su cuenta está pendiente de que el Superadministrador le asigne un rol.');
    if (datos['activo'] !== true) return this.rechazar('La cuenta está desactivada. Comuníquese con el Administrador CRED.');
    this.perfil.set({
      uid: u.uid,
      email: u.email ?? '',
      nombre: (datos['nombre'] as string) ?? u.displayName ?? u.email ?? '',
      cargo: datos['cargo'] as string | undefined,
      rol,
      establecimientoId: (datos['establecimientoId'] as string | null) ?? null,
    });
    this.reiniciarInactividad();
  }

  private async rechazar(mensaje: string) {
    this.errorPerfil.set(mensaje);
    this.perfil.set(null);
    await signOut(auth);
  }

  async ingresar(email: string, password: string): Promise<void> {
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (e) {
      throw new Error(mensajeAuth(e));
    }
    // Espera a que el perfil (claims) esté cargado.
    await new Promise<void>((resolve) => {
      const revisar = () => (this.perfil() || this.errorPerfil() ? resolve() : setTimeout(revisar, 50));
      revisar();
    });
    if (this.errorPerfil()) throw new Error(this.errorPerfil()!);
  }

  async recuperar(email: string): Promise<void> {
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch (e) {
      const code = (e as { code?: string }).code;
      // No revelar si el correo existe o no.
      if (code === 'auth/user-not-found') return;
      throw new Error(mensajeAuth(e));
    }
  }

  async salir(motivo?: string): Promise<void> {
    clearTimeout(this.temporizador);
    await signOut(auth);
    this.perfil.set(null);
    await this.router.navigate(['/ingresar'], motivo ? { queryParams: { motivo } } : {});
  }

  rutaInicio(): string {
    return this.rol() === 'familia' ? '/familia' : '/panel';
  }

  private reiniciarInactividad() {
    if (!this.perfil()) return;
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.salir('inactividad'), MINUTOS_INACTIVIDAD * 60_000);
  }
}

export function mensajeAuth(e: unknown): string {
  const code = (e as { code?: string }).code ?? '';
  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
    case 'auth/invalid-email':
      return 'Correo o contraseña incorrectos.';
    case 'auth/user-disabled':
      return 'La cuenta está desactivada. Comuníquese con el Administrador CRED.';
    case 'auth/too-many-requests':
      return 'Demasiados intentos. Espere unos minutos e inténtelo de nuevo.';
    case 'auth/network-request-failed':
      return 'No hay conexión con el servidor. Verifique su red.';
    case 'auth/operation-not-allowed':
    case 'auth/configuration-not-found':
      return 'El inicio de sesión con correo no está habilitado en Firebase (Authentication > Método de acceso > Correo/contraseña).';
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return 'La apiKey de Firebase no es válida. Revise src/environments/firebase.config.ts.';
    default:
      return 'No se pudo completar la operación. Inténtelo nuevamente.';
  }
}
