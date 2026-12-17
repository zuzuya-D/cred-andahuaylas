# Reglas clínicas

Principio: **el sistema registra, calcula lo verificable y avisa; no diagnostica ni ordena intervenciones.** La decisión clínica corresponde al profesional autorizado.

## Implementado (con pruebas)

| Regla | Implementación | Pruebas |
|---|---|---|
| Edad exacta (años, meses y días cumplidos, hora de Lima; fin de mes y años bisiestos) | `src/app/core/utils/fechas.ts` → `edadExacta` | `fechas.spec.ts` |
| Edad corregida por prematuridad (solo EG < 37 sem) | `edadCorregidaDias`; se muestra como **referencial** | `fechas.spec.ts` |
| IMC = peso (kg) / talla (m)² | Columna calculada en controles, **sin clasificar** | Cálculo directo |
| Alerta de bajo peso al nacer (< 2500 g) | `src/app/core/utils/alertas-nacimiento.ts` | `codigo.spec.ts` (límites 2499/2500) |
| Alerta de prematuridad (< 37 semanas) | `src/app/core/utils/alertas-nacimiento.ts` | `codigo.spec.ts` (límites 36/37) |
| Longitud acostado vs. talla de pie | Campo obligatorio `tipoMedida` en cada control | Formulario |
| Hemoglobina: el valor **observado** se separa del **ajustado** | `valorObservado`; `valorAjustado`/`clasificacion` quedan en `null` | Modelo |
| Altitud de **residencia** del niño (no la del hospital), con su fuente | `residencia.altitudM`, `altitudResidenciaM`, `fuenteAltitud` | Modelo |

## Pendiente: no implementado hasta su validación

| Regla | Qué falta | Dónde se integrará |
|---|---|---|
| Puntajes Z y clasificación de P/E, T/E, P/T, IMC/E y PC/E | Tablas OMS (LMS) oficiales, puntos de corte de la NTS 238, límites de edad por indicador | `core/utils/` (función pura + pruebas con casos de referencia OMS) |
| Ajuste de Hb por altitud | Fórmula o tabla exacta de la NTS 213 y sus modificatorias | Cloud Function al registrar la Hb |
| Clasificación de anemia | Puntos de corte por edad de la NTS 213 | Igual que el anterior |
| Suplementación y tratamiento | Esquemas validados | Solo se registra la indicación del profesional |
| Periodicidad de controles CRED y cobertura oficial | NTS 238 | Agenda (citas sugeridas) y estadísticas |
| Esquema de vacunas por edad (vacunas pendientes) | Calendario Nacional vigente | Libreta → Vacunas |
| Instrumentos de evaluación del desarrollo | NTS 238 | Libreta → Desarrollo |
| Lista de procedimientos de atención inmediata | NTS 214 | `core/constants/catalogos.ts` (marcado `validado: false`) |
| Criterios de alertas adicionales (crecimiento, Hb, desarrollo) | Criterios validados | `functions/src/clinica.ts` |

Toda regla nueva debe registrarse en DOCUMENTACION_NORMATIVA_CRED.md, con su fuente y sus pruebas, antes de activarse.
