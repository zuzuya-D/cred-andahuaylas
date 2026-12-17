import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { where } from 'firebase/firestore';
import { ESTADOS_CITA, TIPOS_CITA } from '../../core/constants/catalogos';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aInputFecha, formatoFecha } from '../../core/utils/fechas';
import { Cita } from '../../core/models/models';

type Vista = 'hoy' | 'proximas' | 'vencidas' | 'inasistencias' | 'historial';

@Component({
  selector: 'app-agenda',
  imports: [FormsModule, RouterLink],
  templateUrl: './agenda.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Agenda {
  private datos = inject(DatosService);
  readonly ESTADOS = ESTADOS_CITA;
  readonly TIPOS = TIPOS_CITA;
  readonly f = formatoFecha;
  readonly vistas: { id: Vista; texto: string }[] = [
    { id: 'hoy', texto: 'Hoy' }, { id: 'proximas', texto: 'Próximas' }, { id: 'vencidas', texto: 'Pendientes vencidas' },
    { id: 'inasistencias', texto: 'Inasistencias' }, { id: 'historial', texto: 'Historial' },
  ];
  readonly vista = signal<Vista>('hoy');
  readonly tipo = signal('');
  readonly citas = signal<Cita[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);

  private clasificar(c: Cita): Vista[] {
    const hoy = aInputFecha(new Date()); const dia = aInputFecha(c.fecha);
    const v: Vista[] = ['historial'];
    if (c.estado === 'programada') {
      if (dia === hoy) v.push('hoy'); else if (dia > hoy) v.push('proximas'); else v.push('vencidas');
    }
    if (c.estado === 'no_asistio') v.push('inasistencias');
    return v;
  }

  private filtradas = computed(() => this.citas().filter((c) => !this.tipo() || c.tipo === this.tipo()));
  readonly conteo = computed(() => {
    const r: Record<Vista, number> = { hoy: 0, proximas: 0, vencidas: 0, inasistencias: 0, historial: 0 };
    for (const c of this.filtradas()) for (const v of this.clasificar(c)) r[v]++;
    return r;
  });
  readonly lista = computed(() => {
    const l = this.filtradas().filter((c) => this.clasificar(c).includes(this.vista()));
    const asc = this.vista() === 'proximas' || this.vista() === 'hoy';
    return l.sort((a, b) => (asc ? 1 : -1) * (a.fecha.toMillis() - b.fecha.toMillis()));
  });

  constructor() {
    const desde = new Date(); desde.setDate(desde.getDate() - 90);
    const hasta = new Date(); hasta.setDate(hasta.getDate() + 120);
    this.datos.listarGrupo<Cita>('citas', where('fecha', '>=', desde), where('fecha', '<=', hasta))
      .then((c) => this.citas.set(c))
      .catch((e) => this.error.set(mensajeError(e)))
      .finally(() => this.cargando.set(false));
  }
}
