# Modelo de datos (Cloud Firestore)

Todos los documentos clínicos llevan `establecimientoId`, y quien los escribe y cuándo (`registradoPor`/`registradoEn`, `actualizadoPor`/`actualizadoEn`).

## Colecciones

| Colección | Contenido | Escribe |
|---|---|---|
| `usuarios/{uid}` | nombre, email, rol, cargo, establecimientoId, activo | Solo servidor |
| `establecimientos/{id}` | nombre, RENIPRESS, ubicación, altitud referencial | Superadmin |
| `madres/{id}` | DNI, nombres, apellidos, fecha de nacimiento, celular, idioma, ocupación | Personal. Se reutiliza por DNI para no duplicar. |
| `padres/{id}` | igual que madres | Personal |
| `ninos/{id}` | ver abajo | Personal (borrador). Código y estado los asigna el servidor. |
| `ninos/{id}/controles` | fecha, pesoKg, tipoMedida (longitud/talla), medidaCm, perimetroCefalicoCm, observaciones | Personal |
| `ninos/{id}/hemoglobinas` | fecha, valorObservado, unidad, tipoPrueba, altitudResidenciaM, fuenteAltitud, ajusteAltitud*, valorAjustado*, clasificacion*, estadoValidacion, visibleFamilia | Personal |
| `ninos/{id}/vacunas` | fecha, vacuna, dosis, lote | Personal |
| `ninos/{id}/desarrollo` | fecha, instrumento, área, resultado | Personal |
| `ninos/{id}/alimentacion` | fecha, tipo, detalle | Personal |
| `ninos/{id}/suplementacion` | fecha, producto, indicación profesional, cantidad | Personal |
| `ninos/{id}/evoluciones` | evolución clínica durante la hospitalización | Personal |
| `ninos/{id}/citas` | fecha, tipo, estado, historial[] | Personal |
| `ninos/{id}/alertas` | tipo, título, detalle, estado, origen, servicio, historial[], justificacionCierre | Personal y servidor |
| `vinculaciones/{uid_ninoId}` | uid, ninoId, parentesco, verificación, estado | Solo servidor |
| `recomendaciones/{id}` | tema, texto, fuente (obligatoria), rango de edad en meses, publicada | Administrador CRED |
| `auditoria/{id}` | acción, recurso, actor, campos modificados, motivo, fecha | Solo servidor |
| `contadores/codigo-AAAAMMDD` | último correlativo del día | Solo servidor |
| `codigos/{codigo}` | índice de unicidad: ninoId, vigente | Solo servidor |

\* `null` hasta que se valide la norma (ver REGLAS_CLINICAS.md).

## Documento `ninos/{id}`

```
estado: 'borrador' | 'confirmado'
codigo, codigoFecha, codigoSecuencia, codigosAnteriores[]   (servidor)
qrToken                                                      (servidor, aleatorio)
identificacion { nombres, apellidoPaterno, apellidoMaterno, sexo, dni, cnv, historiaClinica }
nacimiento { fechaHora, lugar, establecimientoNacimiento, tipoParto }
antecedentes { edadGestacionalSem, edadGestacionalDias, pesoNacerG, longitudCm,
               perimetroCefalicoCm, apgar1, apgar5, reanimacion, complicaciones, condicion }
madreId, padreId, excepcionMadre, padrePendiente
residencia { direccion, comunidad, distrito, provincia, departamento, altitudM, fuenteAltitud }
atencionInmediata { procedimientos: {clave: 'pendiente'|'realizado'|'no_corresponde'}, observaciones }
hospitalizacion { requiere, servicio, fechaIngreso, motivo, intervenciones, traslado }
alta { fecha, condicion, alimentacion, indicaciones, primerControl }
pasoActual, motivoCambio, creadoPor/En, confirmadoPor/En, actualizadoPor/En
```

## Código visible

`APELLIDO_MADRE-APELLIDO_PADRE-AAAAMMDD-NNNN` (p. ej., `QUISPE-HUAMAN-20261216-0001`)

- Primer apellido de la madre y del padre, en mayúsculas, sin tildes y con Ñ→N.
- `AAAAMMDD` es la fecha de nacimiento en hora de Lima.
- `NNNN` es un correlativo **por fecha**, asignado en transacción. Al ser único por día, el código completo nunca se repite.
- Marcadores: `NR` si el padre no está registrado, `SM` en la excepción sin madre.
- Si se corrigen apellidos, el Administrador CRED actualiza el código con un motivo; el anterior queda en `codigosAnteriores`.

## Índices

Están en `firestore.indexes.json`: consultas de grupo por `establecimientoId` (+ `fecha`) para citas, alertas, controles y hemoglobinas; niños por establecimiento y fecha de actualización; auditoría por establecimiento y fecha.
