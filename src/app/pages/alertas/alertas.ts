import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { ESTADOS_ALERTA } from '../../core/constants/catalogos';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { formatoFechaHora } from '../../core/utils/fechas';
import { Alerta, EstadoAlerta } from '../../core/models/models';

@Component({
  selector: 'app-alertas',
  imports: [FormsModule, RouterLink],
  templateUrl: './alertas.html',
  styleUrl: './alertas.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Alertas {
  private datos = inject(DatosService);
  readonly ESTADOS = ESTADOS_ALERTA;
  readonly alertas = signal<Alerta[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly estado = signal<EstadoAlerta | ''>('');
  readonly verCerradas = signal(false);
  readonly fh = formatoFechaHora;
  readonly titulo = computed(() => { const e = this.estado(); return e ? ESTADOS_ALERTA[e].etiqueta : 'Alertas abiertas'; });

  readonly resumen = computed(() =>
    (['nueva', 'en_revision', 'derivada', 'en_seguimiento'] as EstadoAlerta[]).map((v) => ({
      valor: v, etiqueta: ESTADOS_ALERTA[v].etiqueta, n: this.alertas().filter((a) => a.estado === v).length,
    })));

  readonly filtradas = computed(() =>
    this.alertas()
      .filter((a) => (this.estado() ? a.estado === this.estado() : this.verCerradas() || a.estado !== 'cerrada'))
      .sort((a, b) => (b.registradoEn?.toMillis() ?? 0) - (a.registradoEn?.toMillis() ?? 0)));

  constructor() {
    this.datos.listarGrupo<Alerta>('alertas')
      .then((a) => this.alertas.set(a))
      .catch((e) => this.error.set(mensajeError(e)))
      .finally(() => this.cargando.set(false));
  }
}
