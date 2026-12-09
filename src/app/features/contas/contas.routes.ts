import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-contas').then((m) => m.PaginaContas) },
];
