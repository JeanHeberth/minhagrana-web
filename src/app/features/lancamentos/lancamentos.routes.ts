import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  {
    path: '',
    loadComponent: () => import('./pagina-lancamentos').then((m) => m.PaginaLancamentos),
  },
];
