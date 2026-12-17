import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { formatoFecha } from '../../core/utils/fechas';
import { Establecimiento, NOMBRE_ROL, Rol, Usuario } from '../../core/models/models';
import { Icono } from '../../shared/components/icono/icono';

@Component({
  selector: 'app-usuarios',
  imports: [FormsModule, Icono],
  templateUrl: './usuarios.html',
  styleUrl: './usuarios.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Usuarios {
  readonly auth = inject(AuthService);
  private datos = inject(DatosService);
  readonly NOMBRE_ROL = NOMBRE_ROL;
  readonly f = formatoFecha;
  readonly usuarios = signal<Usuario[]>([]);
  readonly establecimientos = signal<Establecimiento[]>([]);
  readonly cargando = signal(true);
  readonly ocupado = signal(false);
  readonly abierto = signal(false);
  readonly error = signal<string | null>(null);
  readonly mensaje = signal<string | null>(null);
  readonly q = signal('');
  readonly filtroRol = signal('');
  /** Filtro: solo los roles que cada uno puede ver (el Administrador CRED no ve superadministradores). */
  readonly rolesVisibles = computed<Rol[]>(() => (this.auth.rol() === 'superadmin' ? ['superadmin', 'admin_cred', 'enfermera', 'familia'] : ['admin_cred', 'enfermera', 'familia']));
  readonly rolesCreables = computed<Rol[]>(() => (this.auth.rol() === 'superadmin' ? ['admin_cred', 'superadmin'] : ['enfermera', 'familia']));
  form = this.vacio();

  /** Cuentas creadas fuera de la app (p. ej. en la consola de Firebase) que esperan un rol. */
  readonly pendientes = computed(() => this.usuarios().filter((u) => !u.rol));
  readonly ROLES_PENDIENTE: Rol[] = ['admin_cred', 'enfermera', 'superadmin'];
  asignacion: Record<string, { rol: Rol; establecimientoId: string; nombre: string; cargo: string }> = {};

  readonly filtrados = computed(() => {
    const q = this.q().toLowerCase().trim();
    return this.usuarios()
      .filter((u) => !!u.rol)
      .filter((u) => (!this.filtroRol() || u.rol === this.filtroRol()) && (!q || `${u.nombre} ${u.email}`.toLowerCase().includes(q)))
      .sort((a, b) => a.nombre.localeCompare(b.nombre));
  });

  constructor() { this.cargar(); }

  private vacio() { return { nombre: '', email: '', rol: (this.auth?.rol() === 'superadmin' ? 'admin_cred' : 'enfermera') as Rol, cargo: '', password: '', establecimientoId: '' }; }

  async cargar() {
    try {
      this.usuarios.set(await this.datos.listarUsuarios());
      if (this.auth.rol() === 'superadmin') this.establecimientos.set(await this.datos.listarEstablecimientos());
    } catch (e) { this.error.set(mensajeError(e)); } finally { this.cargando.set(false); }
  }

  async crear() {
    this.error.set(null); this.mensaje.set(null);
    const f = this.form;
    if (f.nombre.trim().length < 3 || !/^\S+@\S+\.\S+$/.test(f.email.trim())) return this.error.set('Complete el nombre y un correo válido.');
    if (f.password.length < 10) return this.error.set('La contraseña temporal debe tener al menos 10 caracteres.');
    if (this.auth.rol() === 'superadmin' && f.rol !== 'superadmin' && !f.establecimientoId) return this.error.set('Seleccione el establecimiento.');
    this.ocupado.set(true);
    try {
      await this.datos.crearUsuario({ nombre: f.nombre.trim(), email: f.email.trim(), password: f.password, rol: f.rol, cargo: f.cargo.trim(),
        establecimientoId: f.establecimientoId || undefined });
      this.mensaje.set(`Usuario ${f.email.trim()} creado como ${NOMBRE_ROL[f.rol]}.`);
      this.form = this.vacio(); this.abierto.set(false);
      await this.cargar();
    } catch (e) { this.error.set(mensajeError(e)); } finally { this.ocupado.set(false); }
  }

  formAsignar(u: Usuario) {
    return (this.asignacion[u.id] ??= {
      rol: 'admin_cred', establecimientoId: this.establecimientos()[0]?.id ?? '', nombre: u.nombre ?? '', cargo: u.cargo ?? '',
    });
  }

  async asignarRol(u: Usuario) {
    const a = this.formAsignar(u);
    this.error.set(null); this.mensaje.set(null);
    if (a.nombre.trim().length < 3) return this.error.set('Escriba el nombre completo de la persona.');
    if (a.rol !== 'superadmin' && !a.establecimientoId) return this.error.set('Seleccione el establecimiento.');
    if (!confirm(`¿Asignar el rol ${NOMBRE_ROL[a.rol]} a ${u.email}?`)) return;
    this.ocupado.set(true);
    try {
      await this.datos.actualizarUsuario({
        uid: u.id, rol: a.rol, establecimientoId: a.rol === 'superadmin' ? undefined : a.establecimientoId,
        nombre: a.nombre.trim(), cargo: a.cargo.trim(),
      });
      this.mensaje.set(`${u.email} ahora es ${NOMBRE_ROL[a.rol]}. Debe cerrar sesión y volver a ingresar para que el rol se aplique.`);
      delete this.asignacion[u.id];
      await this.cargar();
    } catch (e) { this.error.set(mensajeError(e)); } finally { this.ocupado.set(false); }
  }

  async alternar(u: Usuario) {
    if (u.activo && !confirm(`¿Desactivar la cuenta de ${u.nombre}? Se cerrarán sus sesiones.`)) return;
    this.ocupado.set(true); this.error.set(null);
    try {
      await this.datos.actualizarUsuario({ uid: u.id, activo: !u.activo });
      await this.cargar();
    } catch (e) { this.error.set(mensajeError(e)); } finally { this.ocupado.set(false); }
  }
}
