/**
 * Criterios para alertas automáticas al confirmar un recién nacido.
 *
 * Son definiciones internacionales de la OMS (CIE-10/CIE-11), no clasificaciones
 * nutricionales. La redacción final de la alerta y el umbral deben confirmarse con
 * la NTS N.º 214-MINSA/DGIESP-2024 (ver PENDIENTES_VALIDACION_ENFERMERIA.md).
 *   - Bajo peso al nacer: peso < 2500 g.
 *   - Nacimiento prematuro: < 37 semanas completas de gestación.
 * Las alertas solo avisan; la decisión clínica corresponde al profesional.
 */

export const UMBRAL_BAJO_PESO_G = 2500;
export const UMBRAL_PREMATURIDAD_SEM = 37;

export interface AlertaPropuesta {
  tipo: 'bajo_peso_nacer' | 'prematuridad';
  titulo: string;
  detalle: string;
}

export function alertasNacimiento(pesoNacerG: number | null | undefined, edadGestacionalSem: number | null | undefined): AlertaPropuesta[] {
  const alertas: AlertaPropuesta[] = [];
  if (typeof pesoNacerG === 'number' && pesoNacerG > 0 && pesoNacerG < UMBRAL_BAJO_PESO_G) {
    alertas.push({
      tipo: 'bajo_peso_nacer',
      titulo: 'Bajo peso al nacer',
      detalle: `Peso registrado al nacer: ${pesoNacerG} g (< ${UMBRAL_BAJO_PESO_G} g).`,
    });
  }
  if (typeof edadGestacionalSem === 'number' && edadGestacionalSem > 0 && edadGestacionalSem < UMBRAL_PREMATURIDAD_SEM) {
    alertas.push({
      tipo: 'prematuridad',
      titulo: 'Nacimiento prematuro',
      detalle: `Edad gestacional registrada: ${edadGestacionalSem} semanas (< ${UMBRAL_PREMATURIDAD_SEM}).`,
    });
  }
  return alertas;
}
