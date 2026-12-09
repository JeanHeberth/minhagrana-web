import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-categorias').then((m) => m.PaginaCategorias) },
];
