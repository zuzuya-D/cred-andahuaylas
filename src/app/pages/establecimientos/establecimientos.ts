import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { Establecimiento } from '../../core/models/models';

@Component({
  selector: 'app-establecimientos',
  imports: [FormsModule],
  templateUrl: './establecimientos.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Establecimientos {
  private datos = inject(DatosService);
  readonly lista = signal<Establecimiento[]>([]);
  readonly error = signal<string | null>(null);
  readonly editando = signal(false);
  form: Establecimiento = this.vacio();

  constructor() { this.cargar(); }
  private vacio(): Establecimiento { return { id: '', nombre: '', codigoRenipress: '', departamento: 'Apurímac', provincia: 'Andahuaylas', distrito: '', activo: true }; }
  nuevo() { this.form = this.vacio(); this.editando.set(false); }
  editar(e: Establecimiento) { this.form = { ...e }; this.editando.set(true); }

  async cargar() { try { this.lista.set(await this.datos.listarEstablecimientos()); } catch (e) { this.error.set(mensajeError(e)); } }

  async guardar() {
    this.error.set(null);
    if (!/^[a-z0-9-]{3,40}$/.test(this.form.id)) return this.error.set('El identificador debe tener 3–40 caracteres: minúsculas, números o guiones.');
    if (this.form.nombre.trim().length < 3) return this.error.set('Indique el nombre.');
    try { await this.datos.guardarEstablecimiento({ ...this.form, nombre: this.form.nombre.trim() }); this.nuevo(); await this.cargar(); }
    catch (e) { this.error.set(mensajeError(e)); }
  }
}
