# Arquitectura

> **Desde la versión 0.3.0 el sistema funciona con el plan gratuito Spark, sin Cloud Functions.** Lo que antes hacían las funciones (alta de usuarios, código visible, vinculación y auditoría) ahora lo hace la app, y `firestore.rules` lo verifica. Ver HISTORIAL_DE_CAMBIOS.md (0.3.0). La descripción de abajo conserva el diseño anterior como referencia.

## Visión general

```
 Navegador (Angular 22)
   │  Firebase JS SDK
   ├── Authentication ── sesión por pestaña, cierre por 30 min de inactividad
   ├── Firestore ─────── lecturas y escrituras clínicas, validadas por Security Rules
   └── Cloud Functions ─ operaciones que el cliente no puede hacer:
         confirmarRegistro   correlativo único + código visible (transacción)
         actualizarCodigo    corrección autorizada del código (Administrador CRED)
         crearUsuario        alta de usuarios y asignación de rol (custom claims)
         actualizarUsuario   activar o desactivar y cambiar el rol (nunca el propio)
         vincularFamiliar    vinculación verificada madre/padre ↔ niño
         revocarVinculacion
         auditar*            triggers que registran toda escritura clínica
```

## Decisiones

| Decisión | Motivo |
|---|---|
| Angular + Firebase | Es la tecnología que pide el proyecto. Hosting, autenticación y base de datos administrados, con bajo costo de operación. |
| Roles en custom claims, no en un documento editable | Las Security Rules los leen del token y ningún usuario puede modificarlos. |
| Código visible asignado por el servidor en transacción | Garantiza que el correlativo no se repita aunque dos enfermeras confirmen al mismo tiempo. |
| ID interno aleatorio (Firestore) independiente del código | El código visible puede corregirse sin romper las relaciones. |
| Registros clínicos como subcolecciones de `ninos/{id}` | Hay permisos por niño y las consultas de grupo se limitan al establecimiento. |
| Campo `establecimientoId` en cada documento | Aísla los datos por establecimiento. |
| Sin borrado de registros confirmados | Las correcciones exigen motivo y quedan en la auditoría. |
| Gráficos SVG propios | Sin dependencias pesadas, accesibles (tooltip y vista de tabla). |
| Proyecto `demo-` en desarrollo | Los emuladores no tocan la nube ni datos reales. |

## Frontend

```
src/app/
  core/
    config/      firebase.ts (inicialización y emuladores)
    constants/   catalogos.ts
    guards/      authGuard, rolGuard, invitadoGuard, inicioGuard, cambiosSinGuardarGuard (+ spec)
    models/      models.ts
    services/    auth.service.ts, datos.service.ts, sesion.ts (contrato que usan los guards)
    utils/       fechas.ts (+ spec), nino.utils.ts
  layout/shell/  barra lateral por rol y encabezado institucional
  shared/components/
    graficos/    grafico-barras, grafico-linea, escala (ejes)
    icono/, logo-hospital/
  pages/         cada pantalla con sus archivos .ts, .html y .scss
    login/            inicio de sesión y recuperación de contraseña
    panel/            panel por rol (superadmin, admin CRED, enfermera)
    registro/         asistente de 9 pasos del recién nacido
    ninos/            búsqueda de niños (y apertura por QR)
    libreta/          libreta digital con pestañas + componente genérico de registros
    alertas/, agenda/, estadisticas/, recomendaciones/, usuarios/, establecimientos/, auditoria/
    familia/          portal de madres y padres
```

Todas las rutas usan carga diferida (`loadComponent`) y un guard por rol.
