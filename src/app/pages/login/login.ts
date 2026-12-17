import { ChangeDetectionStrategy, Component, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { UsuarioDemo } from '../../../environments/entorno';
import { Rol } from '../../core/models/models';
import { AuthService } from '../../core/services/auth.service';
import { Icono } from '../../shared/components/icono/icono';
import { LogoHospital } from '../../shared/components/logo-hospital/logo-hospital';

@Component({
  selector: 'app-login',
  imports: [FormsModule, Icono, LogoHospital],
  templateUrl: './login.html',
  styleUrl: './login.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Login {
  private auth = inject(AuthService);
  private router = inject(Router);

  /** ?motivo=inactividad */
  readonly motivo = input<string>();

  readonly modo = signal<'ingreso' | 'recuperar'>('ingreso');
  readonly verClave = signal(false);
  readonly enviando = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly anio = new Date().getFullYear();

  email = '';
  clave = '';

  // ---------- Acceso rápido del DEMO (solo con emuladores; null en producción) ----------
  readonly demo = environment.demo;
  /** En el demo se muestran primero los roles; se puede cambiar a correo y contraseña. */
  readonly vistaDemo = signal<'roles' | 'correo'>('roles');
  readonly rolIngresando = signal<Rol | null>(null);
  readonly ICONO_ROL: Record<Rol, string> = { enfermera: 'ninos', admin_cred: 'estadisticas', familia: 'corazon', superadmin: 'establecimiento' };

  async ingresarComo(u: UsuarioDemo) {
    if (!this.demo) return;
    this.email = u.email;
    this.clave = this.demo.clave;
    this.rolIngresando.set(u.rol);
    await this.ingresar();
    this.rolIngresando.set(null);
  }

  async ingresar() {
    this.error.set(null);
    if (!this.email.trim() || !this.clave) {
      this.error.set('Ingrese su correo y contraseña.');
      return;
    }
    this.enviando.set(true);
    try {
      await this.auth.ingresar(this.email, this.clave);
      await this.router.navigateByUrl(this.auth.rutaInicio());
    } catch (e) {
      this.error.set((e as Error).message);
      this.clave = '';
    } finally {
      this.enviando.set(false);
    }
  }

  async recuperar() {
    this.error.set(null);
    this.mensaje.set(null);
    if (!/^\S+@\S+\.\S+$/.test(this.email.trim())) {
      this.error.set('Ingrese un correo electrónico válido.');
      return;
    }
    this.enviando.set(true);
    try {
      await this.auth.recuperar(this.email);
      this.mensaje.set('Si el correo está registrado, recibirá un enlace para restablecer su contraseña.');
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.enviando.set(false);
    }
  }

  cambiarModo(m: 'ingreso' | 'recuperar') {
    this.modo.set(m);
    this.error.set(null);
    this.mensaje.set(null);
  }
}
