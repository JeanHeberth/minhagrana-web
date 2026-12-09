import { Routes } from '@angular/router';
import { authGuard } from './features/auth/auth-guard';
import { Shell } from './core/layout/shell';
import { ROTAS as ROTAS_AUTH } from './features/auth/auth.routes';

export const routes: Routes = [
  // Rotas com caminho próprio (login etc.), sem path vazio, para não capturar '/'.
  ...ROTAS_AUTH,
  {
    path: '',
    component: Shell,
    canActivateChild: [authGuard],
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadChildren: () => import('./features/dashboard/dashboard.routes').then((m) => m.ROTAS),
      },
      {
        path: 'lancamentos',
        loadChildren: () =>
          import('./features/lancamentos/lancamentos.routes').then((m) => m.ROTAS),
      },
      {
        path: 'contas',
        loadChildren: () => import('./features/contas/contas.routes').then((m) => m.ROTAS),
      },
      {
        path: 'categorias',
        loadChildren: () => import('./features/categorias/categorias.routes').then((m) => m.ROTAS),
      },
      {
        path: 'orcamentos',
        loadChildren: () => import('./features/orcamentos/orcamentos.routes').then((m) => m.ROTAS),
      },
      {
        path: 'relatorios',
        loadChildren: () => import('./features/relatorios/relatorios.routes').then((m) => m.ROTAS),
      },
      {
        path: 'perfil',
        loadChildren: () => import('./features/perfil/perfil.routes').then((m) => m.ROTAS),
      },
    ],
  },
  {
    path: '**',
    loadComponent: () =>
      import('./core/erros/pagina-nao-encontrada').then((m) => m.PaginaNaoEncontrada),
  },
];
