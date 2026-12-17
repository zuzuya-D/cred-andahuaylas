import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { filter } from 'rxjs';
import { AuthService } from '../../core/services/auth.service';
import { DatosService } from '../../core/services/datos.service';
import { NOMBRE_ROL, Rol } from '../../core/models/models';
import { Icono } from '../../shared/components/icono/icono';
import { LogoHospital } from '../../shared/components/logo-hospital/logo-hospital';

interface ItemMenu { ruta: string; texto: string; icono: string; roles: Rol[] }

const MENU: ItemMenu[] = [
  { ruta: '/panel', texto: 'Panel principal', icono: 'panel', roles: ['superadmin', 'admin_cred', 'enfermera'] },
  { ruta: '/ninos/nuevo', texto: 'Registrar recién nacido', icono: 'nuevo', roles: ['admin_cred', 'enfermera'] },
  { ruta: '/ninos', texto: 'Niños registrados', icono: 'ninos', roles: ['admin_cred', 'enfermera'] },
  { ruta: '/agenda', texto: 'Agenda y seguimiento', icono: 'agenda', roles: ['admin_cred', 'enfermera'] },
  { ruta: '/alertas', texto: 'Alertas y derivaciones', icono: 'alerta', roles: ['admin_cred', 'enfermera'] },
  { ruta: '/estadisticas', texto: 'Estadísticas y reportes', icono: 'estadisticas', roles: ['admin_cred'] },
  { ruta: '/recomendaciones', texto: 'Recomendaciones', icono: 'hoja', roles: ['admin_cred'] },
  { ruta: '/usuarios', texto: 'Usuarios', icono: 'usuarios', roles: ['superadmin', 'admin_cred'] },
  { ruta: '/establecimientos', texto: 'Establecimientos', icono: 'establecimiento', roles: ['superadmin'] },
  { ruta: '/auditoria', texto: 'Auditoría', icono: 'auditoria', roles: ['superadmin', 'admin_cred'] },
  { ruta: '/familia', texto: 'Mis niños', icono: 'libro', roles: ['familia'] },
];

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, Icono, LogoHospital],
  templateUrl: './shell.html',
  styleUrl: './shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Shell {
  readonly auth = inject(AuthService);
  private datos = inject(DatosService);
  readonly menuAbierto = signal(false);
  readonly establecimiento = signal<string>('Hospital Sub Regional de Andahuaylas');
  readonly perfil = this.auth.perfil;
  readonly nombreRol = computed(() => (this.perfil() ? NOMBRE_ROL[this.perfil()!.rol] : ''));
  readonly menu = computed(() => MENU.filter((m) => m.roles.includes(this.perfil()?.rol as Rol)));
  readonly iniciales = computed(() =>
    (this.perfil()?.nombre ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase(),
  );

  constructor() {
    inject(Router).events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => this.menuAbierto.set(false));
    const est = this.perfil()?.establecimientoId;
    if (est) this.datos.obtenerEstablecimiento(est).then((e) => e && this.establecimiento.set(e.nombre)).catch(() => undefined);
  }

}
