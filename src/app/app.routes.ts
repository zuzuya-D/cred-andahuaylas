import { Routes } from '@angular/router';
import { authGuard, cambiosSinGuardarGuard, inicioGuard, invitadoGuard, rolGuard } from './core/guards';
import { Rol } from './core/models/models';

const PERSONAL: Rol[] = ['admin_cred', 'enfermera'];

export const routes: Routes = [
  { path: '', pathMatch: 'full', canActivate: [inicioGuard], children: [] },
  {
    path: 'ingresar',
    canActivate: [invitadoGuard],
    title: 'Ingresar · CRED ANDAHUAYLAS',
    loadComponent: () => import('./pages/login/login').then((m) => m.Login),
  },
  {
    path: '',
    canActivate: [authGuard],
    loadComponent: () => import('./layout/shell/shell').then((m) => m.Shell),
    children: [
      { path: 'panel', title: 'Panel · CRED ANDAHUAYLAS', data: { roles: ['superadmin', 'admin_cred', 'enfermera'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/panel/panel').then((m) => m.Panel) },
      { path: 'ninos', title: 'Niños registrados · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/ninos/ninos-lista').then((m) => m.NinosLista) },
      { path: 'ninos/nuevo', title: 'Registrar recién nacido · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard], canDeactivate: [cambiosSinGuardarGuard],
        loadComponent: () => import('./pages/registro/registro-nino').then((m) => m.RegistroNino) },
      { path: 'ninos/:id/registro', title: 'Registro de recién nacido · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard], canDeactivate: [cambiosSinGuardarGuard],
        loadComponent: () => import('./pages/registro/registro-nino').then((m) => m.RegistroNino) },
      { path: 'ninos/:id', title: 'Libreta digital · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/libreta/libreta').then((m) => m.Libreta) },
      { path: 'alertas', title: 'Alertas y derivaciones · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/alertas/alertas').then((m) => m.Alertas) },
      { path: 'agenda', title: 'Agenda y seguimiento · CRED', data: { roles: PERSONAL }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/agenda/agenda').then((m) => m.Agenda) },
      { path: 'estadisticas', title: 'Estadísticas y reportes · CRED', data: { roles: ['admin_cred'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/estadisticas/estadisticas').then((m) => m.Estadisticas) },
      { path: 'recomendaciones', title: 'Recomendaciones educativas · CRED', data: { roles: ['admin_cred'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/recomendaciones/recomendaciones').then((m) => m.Recomendaciones) },
      { path: 'usuarios', title: 'Usuarios · CRED', data: { roles: ['superadmin', 'admin_cred'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/usuarios/usuarios').then((m) => m.Usuarios) },
      { path: 'establecimientos', title: 'Establecimientos · CRED', data: { roles: ['superadmin'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/establecimientos/establecimientos').then((m) => m.Establecimientos) },
      { path: 'auditoria', title: 'Auditoría · CRED', data: { roles: ['superadmin', 'admin_cred'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/auditoria/auditoria').then((m) => m.Auditoria) },
      { path: 'familia', title: 'Mi familia · CRED', data: { roles: ['familia'] }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/familia/familia-inicio').then((m) => m.FamiliaInicio) },
      { path: 'familia/:id', title: 'Libreta digital · CRED', data: { roles: ['familia'], modoFamilia: true }, canActivate: [rolGuard],
        loadComponent: () => import('./pages/libreta/libreta').then((m) => m.Libreta) },
    ],
  },
  { path: '**', redirectTo: '' },
];
