import { ChangeDetectionStrategy, Component, computed, inject, input, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { aDate, edadExacta, formatoFecha } from '../../core/utils/fechas';
import { Nino } from '../../core/models/models';
import { Icono } from '../../shared/components/icono/icono';
import { nombreCompleto } from '../../core/utils/nino.utils';

function sinTildes(s: string): string {
  return s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

@Component({
  selector: 'app-ninos-lista',
  imports: [FormsModule, RouterLink, Icono],
  templateUrl: './ninos-lista.html',
  styleUrl: './ninos-lista.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class NinosLista implements OnInit {
  /** ?qr=<token> desde el código QR de la libreta. */
  readonly qr = input<string>();
  private datos = inject(DatosService);
  private router = inject(Router);
  readonly ninos = signal<Nino[]>([]);
  readonly cargando = signal(true);
  readonly error = signal<string | null>(null);
  readonly texto = signal('');
  readonly estado = signal('');
  readonly sexo = signal('');
  readonly formatoFecha = formatoFecha;
  readonly nombre = nombreCompleto;

  readonly filtrados = computed(() => {
    const q = sinTildes(this.texto().trim());
    return this.ninos().filter((n) => {
      if (this.estado() && n.estado !== this.estado()) return false;
      if (this.sexo() && n.identificacion.sexo !== this.sexo()) return false;
      if (!q) return true;
      const pajar = sinTildes([
        n.codigo, nombreCompleto(n), n.identificacion.dni, n.identificacion.historiaClinica, n.identificacion.cnv,
        n.residencia.comunidad, n.residencia.distrito, ...(n.codigosAnteriores ?? []),
      ].filter(Boolean).join(' '));
      return pajar.includes(q);
    });
  });

  ngOnInit() {
    this.datos.listarNinos()
      .then((n) => {
        this.ninos.set(n);
        const qr = this.qr();
        if (qr) {
          const hallado = n.find((x) => x.qrToken === qr);
          if (hallado) this.router.navigate(['/ninos', hallado.id], { replaceUrl: true });
          else this.error.set('El código QR no corresponde a un registro de este establecimiento.');
        }
      })
      .catch((e) => this.error.set(mensajeError(e)))
      .finally(() => this.cargando.set(false));
  }

  edad(n: Nino): string {
    const d = aDate(n.nacimiento.fechaHora);
    return d ? (edadExacta(d, new Date())?.texto ?? '—') : '—';
  }

  abrir(n: Nino) {
    this.router.navigate(n.estado === 'borrador' ? ['/ninos', n.id, 'registro'] : ['/ninos', n.id]);
  }
}
