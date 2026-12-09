import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-orcamentos').then((m) => m.PaginaOrcamentos) },
];
