import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-dashboard').then((m) => m.PaginaDashboard) },
];
