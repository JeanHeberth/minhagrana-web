import { Routes } from '@angular/router';

export const ROTAS: Routes = [
  { path: 'login', loadComponent: () => import('./pagina-login').then((m) => m.PaginaLogin) },
  {
    path: 'cadastro',
    loadComponent: () => import('./pagina-cadastro').then((m) => m.PaginaCadastro),
  },
  {
    path: 'esqueci-senha',
    loadComponent: () => import('./pagina-esqueci-senha').then((m) => m.PaginaEsqueciSenha),
  },
  {
    path: 'redefinir-senha',
    loadComponent: () => import('./pagina-redefinir-senha').then((m) => m.PaginaRedefinirSenha),
  },
];
