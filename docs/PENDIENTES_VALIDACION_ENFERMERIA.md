# Pendientes de validación – Enfermería

Marque cada punto como **Validado / Corregir** e indique el sustento (norma y numeral).

## A. Decisiones del registro y del código

1. **Fecha en el código**: se usa la **fecha de nacimiento** (no la del registro). ¿Correcto?
2. **Orden de los apellidos en el código**: madre primero y padre después (`QUISPE-HUAMAN-…`), como pide el documento del proyecto. ¿Correcto?
3. **Marcadores**: `NR` (padre no registrado) y `SM` (excepción sin madre). ¿Son aceptables?
4. **Correlativo**: es único por fecha de nacimiento en todo el sistema. ¿Debe reiniciarse por establecimiento?
5. **Datos obligatorios para confirmar**: sexo, fecha y hora de nacimiento, y madre (o excepción justificada). ¿Falta alguno (p. ej., peso al nacer, CNV)?
6. Rangos de plausibilidad (solo avisos de digitación): peso al nacer 300–6500 g, longitud 25–65 cm, PC 18–45 cm, EG 20–45 semanas.

## B. Catálogos por contrastar con la norma

7. Lista de procedimientos de atención inmediata (NTS 214), en `core/constants/catalogos.ts`.
8. Lista de vacunas y nombres (Calendario Nacional vigente).
9. Servicios de hospitalización y derivación: Neonatología, Pediatría, Emergencia, UCIN, Nutrición y otros.
10. Condiciones al alta, tipos de alimentación y tipos de prueba de Hb.
11. Campos de la libreta oficial del MINSA vigente que falten en la libreta digital.

## C. Reglas clínicas (ver REGLAS_CLINICAS.md)

12. Tablas y puntos de corte para la clasificación nutricional (NTS 238 + OMS).
13. Fórmula o tabla del ajuste de Hb por altitud y puntos de corte de anemia (NTS 213 y RM 429-2024).
14. Hasta qué edad se usa la edad corregida en prematuros.
15. Periodicidad de los controles CRED por edad, para la agenda automática y la cobertura oficial.
16. Instrumentos de evaluación del desarrollo.
17. Texto de las alertas automáticas (bajo peso, prematuridad) y servicio sugerido.
18. Agrupación de edades en los reportes (0–5, 6–11, 12–23, 24–35, 36–59 meses, ≥ 60).

## D. Portal familiar y privacidad

19. ¿Qué resultados de Hb se muestran a la familia? Hoy solo los que el profesional autoriza.
20. Documento aceptado para verificar la vinculación (DNI de la madre o del padre, partida, etc.).
21. Texto del consentimiento informado.
22. Contenido educativo con su fuente oficial (se registra desde «Recomendaciones»).

## E. Institucional

23. Logotipo del hospital: **recibido** (16/12/2026). Pendiente: confirmar la autorización de uso y obtener una versión en alta resolución o SVG.
24. Código RENIPRESS del hospital.
25. Proyecto Firebase institucional, dominio (`credandahuaylas.web.app` u otro) y responsable técnico.
