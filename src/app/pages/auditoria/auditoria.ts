import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Timestamp } from 'firebase/firestore';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { formatoFechaHora } from '../../core/utils/fechas';
import { RegistroGenerico } from '../../core/models/models';

@Component({
  selector: 'app-auditoria',
  imports: [FormsModule],
  templateUrl: './auditoria.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Auditoria {
  private datos = inject(DatosService);
  readonly registros = signal<RegistroGenerico[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly q = signal('');
  readonly filtrados = computed(() => {
    const q = this.q().toLowerCase();
    return this.registros().filter((r) => !q || JSON.stringify([r['accion'], r['recurso'], r['motivo'], r['detalle']]).toLowerCase().includes(q));
  });

  constructor() {
    this.datos.listarAuditoria(300).then((r) => this.registros.set(r)).catch((e) => this.error.set(mensajeError(e))).finally(() => this.cargando.set(false));
  }
  fh(v: unknown) { return formatoFechaHora(v as Timestamp); }
  campos(a: RegistroGenerico) { return ((a['campos'] as string[]) ?? []).join(', ') || '—'; }
  detalle(a: RegistroGenerico) { return a['detalle'] ? JSON.stringify(a['detalle']) : '—'; }
}
