import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aDate, edadExacta, formatoFecha } from '../../core/utils/fechas';
import { Nino, Vinculacion } from '../../core/models/models';
import { Icono } from '../../shared/components/icono/icono';
import { nombreCompleto } from '../../core/utils/nino.utils';

@Component({
  selector: 'app-familia-inicio',
  imports: [RouterLink, Icono],
  templateUrl: './familia-inicio.html',
  styleUrl: './familia-inicio.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FamiliaInicio {
  readonly auth = inject(AuthService);
  private datos = inject(DatosService);
  readonly ninos = signal<Nino[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly nombre = nombreCompleto;
  readonly f = formatoFecha;

  constructor() { this.cargar(); }

  private async cargar() {
    try {
      const v: Vinculacion[] = await this.datos.misVinculaciones();
      const ns = await Promise.all(v.map((x) => this.datos.obtenerNino(x.ninoId)));
      this.ninos.set(ns.filter((n): n is Nino => !!n));
    } catch (e) {
      this.error.set(mensajeError(e));
    } finally {
      this.cargando.set(false);
    }
  }

  edad(n: Nino): string {
    const d = aDate(n.nacimiento.fechaHora);
    return d ? `Edad: ${edadExacta(d, new Date())?.texto ?? '—'}` : '';
  }
}
