import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: '', loadComponent: () => import('./pagina-perfil').then((m) => m.PaginaPerfil) },
];
