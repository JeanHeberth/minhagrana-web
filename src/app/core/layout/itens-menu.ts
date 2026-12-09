export interface ItemMenu {
  rotulo: string;
  rota: string;
  icone: string;
  testId: string;
}

/** Itens do menu lateral (desktop), na ordem das telas T05 a T13. */
export const ITENS_MENU_LATERAL: readonly ItemMenu[] = [
  { rotulo: 'Dashboard', rota: '/', icone: 'dashboard', testId: 'menu-dashboard' },
  {
    rotulo: 'Lançamentos',
    rota: '/lancamentos',
    icone: 'receipt_long',
    testId: 'menu-lancamentos',
  },
  { rotulo: 'Contas', rota: '/contas', icone: 'account_balance_wallet', testId: 'menu-contas' },
  { rotulo: 'Categorias', rota: '/categorias', icone: 'category', testId: 'menu-categorias' },
  { rotulo: 'Orçamentos', rota: '/orcamentos', icone: 'savings', testId: 'menu-orcamentos' },
  { rotulo: 'Relatórios', rota: '/relatorios', icone: 'bar_chart', testId: 'menu-relatorios' },
  { rotulo: 'Perfil', rota: '/perfil', icone: 'person', testId: 'menu-perfil' },
];

/** Quatro abas fixas da navegação inferior; a quinta é "Mais". */
export const ITENS_NAVEGACAO_INFERIOR: readonly ItemMenu[] = [
  { rotulo: 'Início', rota: '/', icone: 'home', testId: 'nav-inicio' },
  { rotulo: 'Lançamentos', rota: '/lancamentos', icone: 'receipt_long', testId: 'nav-lancamentos' },
  { rotulo: 'Contas', rota: '/contas', icone: 'account_balance_wallet', testId: 'nav-contas' },
  { rotulo: 'Orçamentos', rota: '/orcamentos', icone: 'savings', testId: 'nav-orcamentos' },
];

/** Destinos que a aba "Mais" abre. */
export const ITENS_MAIS: readonly ItemMenu[] = [
  { rotulo: 'Categorias', rota: '/categorias', icone: 'category', testId: 'nav-mais-categorias' },
  { rotulo: 'Relatórios', rota: '/relatorios', icone: 'bar_chart', testId: 'nav-mais-relatorios' },
  { rotulo: 'Perfil', rota: '/perfil', icone: 'person', testId: 'nav-mais-perfil' },
];
