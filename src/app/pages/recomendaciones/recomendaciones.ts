import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatosService, mensajeError } from '../../core/services/datos.service';
import { Recomendacion } from '../../core/models/models';

const TEMAS = ['Lactancia materna', 'Alimentación complementaria', 'Alimentos ricos en hierro', 'Higiene', 'Vacunación', 'Desarrollo infantil', 'Controles CRED'];

@Component({
  selector: 'app-recomendaciones',
  imports: [FormsModule],
  templateUrl: './recomendaciones.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class Recomendaciones {
  private datos = inject(DatosService);
  readonly TEMAS = TEMAS;
  readonly lista = signal<Recomendacion[]>([]);
  readonly error = signal<string | null>(null);
  form: Omit<Recomendacion, 'id'> & { id?: string } = this.vacio();

  constructor() { this.cargar(); }

  private vacio() { return { tema: TEMAS[0], texto: '', fuente: '', edadMinMeses: 0, edadMaxMeses: 60, publicada: false }; }
  nuevo() { this.form = this.vacio(); }
  editar(r: Recomendacion) { this.form = { ...r }; }

  async cargar() {
    try { this.lista.set(await this.datos.listarRecomendaciones()); } catch (e) { this.error.set(mensajeError(e)); }
  }

  async guardar() {
    this.error.set(null);
    const f = this.form;
    if (f.texto.trim().length < 10) return this.error.set('El texto debe tener al menos 10 caracteres.');
    if (f.fuente.trim().length < 5) return this.error.set('Indique la fuente oficial.');
    if (!Number.isInteger(f.edadMinMeses) || !Number.isInteger(f.edadMaxMeses) || f.edadMinMeses > f.edadMaxMeses) {
      return this.error.set('Revise el rango de edad (meses enteros).');
    }
    try {
      await this.datos.guardarRecomendacion({ ...f, texto: f.texto.trim(), fuente: f.fuente.trim() });
      this.nuevo();
      await this.cargar();
    } catch (e) {
      this.error.set(mensajeError(e));
    }
  }
}
