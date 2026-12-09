import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-relatorios').then((m) => m.PaginaRelatorios) },
];
