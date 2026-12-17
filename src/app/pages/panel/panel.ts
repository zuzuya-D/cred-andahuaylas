import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { where } from 'firebase/firestore';
import { AuthService } from '../../core/services/auth.service';
import { ESTADOS_ALERTA, ESTADOS_CITA } from '../../core/constants/catalogos';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aDate, formatoFecha, formatoFechaHora } from '../../core/utils/fechas';
import { Alerta, Cita, Nino, RegistroGenerico, Usuario } from '../../core/models/models';
import { Icono } from '../../shared/components/icono/icono';

@Component({
  selector: 'app-panel',
  imports: [RouterLink, Icono],
  templateUrl: './panel.html',
  styleUrl: './panel.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Panel {
  readonly auth = inject(AuthService);
  private datos = inject(DatosService);

  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly ninos = signal<Nino[]>([]);
  readonly alertas = signal<Alerta[]>([]);
  readonly citas = signal<Cita[]>([]);
  readonly usuarios = signal<Usuario[]>([]);
  readonly auditoria = signal<RegistroGenerico[]>([]);
  readonly numEstablecimientos = signal(0);

  readonly ESTADOS_ALERTA = ESTADOS_ALERTA;
  readonly ESTADOS_CITA = ESTADOS_CITA;
  readonly formatoFecha = formatoFecha;
  readonly formatoFechaHora = formatoFechaHora;

  readonly saludo = computed(() => {
    const h = Number(new Intl.DateTimeFormat('es-PE', { hour: 'numeric', hourCycle: 'h23', timeZone: 'America/Lima' }).format(new Date()));
    return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
  });
  readonly hoyTexto = new Intl.DateTimeFormat('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' }).format(new Date());

  readonly confirmados = computed(() => this.ninos().filter((n) => n.estado === 'confirmado'));
  readonly borradores = computed(() => this.ninos().filter((n) => n.estado === 'borrador'));
  readonly misBorradores = computed(() => this.borradores().filter((n) => n.creadoPor === this.auth.perfil()?.uid));
  readonly alertasAbiertas = computed(() => this.alertas().filter((a) => a.estado !== 'cerrada'));
  readonly alertasNuevas = computed(() => this.alertas().filter((a) => a.estado === 'nueva'));

  private inicioHoy(): Date { const d = new Date(); d.setHours(0, 0, 0, 0); return d; }
  readonly citasProgramadas = computed(() => this.citas().filter((c) => c.estado === 'programada'));
  readonly citasHoy = computed(() => {
    const ini = this.inicioHoy().getTime(), fin = ini + 86_400_000;
    return this.citasProgramadas().filter((c) => { const t = aDate(c.fecha)!.getTime(); return t >= ini && t < fin; });
  });
  readonly citasVencidas = computed(() => this.citasProgramadas().filter((c) => aDate(c.fecha)!.getTime() < this.inicioHoy().getTime()));
  readonly proximasCitas = computed(() =>
    this.citasProgramadas()
      .filter((c) => aDate(c.fecha)!.getTime() >= this.inicioHoy().getTime())
      .sort((a, b) => a.fecha.toMillis() - b.fecha.toMillis())
      .slice(0, 8),
  );
  readonly nacimientosMes = computed(() => {
    const ahora = new Date();
    return this.confirmados().filter((n) => {
      const d = aDate(n.nacimiento.fechaHora);
      return d && d.getMonth() === ahora.getMonth() && d.getFullYear() === ahora.getFullYear();
    }).length;
  });
  readonly usuariosActivos = computed(() => this.usuarios().filter((u) => u.activo).length);

  constructor() {
    this.cargar();
  }

  async cargar() {
    this.cargando.set(true);
    this.error.set(null);
    try {
      const rol = this.auth.rol();
      if (rol === 'superadmin') {
        const [u, e, a] = await Promise.all([
          this.datos.listarUsuarios(), this.datos.listarEstablecimientos(), this.datos.listarAuditoria(10),
        ]);
        this.usuarios.set(u); this.numEstablecimientos.set(e.length); this.auditoria.set(a);
      } else {
        const desde = new Date(); desde.setDate(desde.getDate() - 60);
        const [n, al, c] = await Promise.all([
          this.datos.listarNinos(),
          this.datos.listarGrupo<Alerta>('alertas'),
          this.datos.listarGrupo<Cita>('citas', where('fecha', '>=', desde)),
        ]);
        this.ninos.set(n); this.alertas.set(al); this.citas.set(c);
      }
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  nombreNino(n: Nino): string {
    const i = n.identificacion;
    const nombre = [i.nombres, i.apellidoPaterno, i.apellidoMaterno].filter(Boolean).join(' ');
    return nombre || 'Recién nacido sin nombre registrado';
  }
}
