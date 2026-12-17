import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';

/**
 * Logotipo OFICIAL del Hospital Sub Regional de Andahuaylas.
 * El archivo debe colocarse en public/logo/logo-hospital.png (proporcionado por el hospital).
 * Si no existe, se muestra un espacio reservado: no se dibuja ni inventa ningún logotipo.
 */
@Component({
  selector: 'app-logo-hospital',
  templateUrl: './logo-hospital.html',
  styleUrl: './logo-hospital.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LogoHospital {
  readonly alto = input(64);
  readonly fallo = signal(false);
}
