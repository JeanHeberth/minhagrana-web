import { Page } from '@playwright/test';

/** Moldura das telas logadas: menu lateral (desktop) e navegação inferior (celular). */
export class ShellPage {
  constructor(private readonly page: Page) {}

  menuLateral() {
    return this.page.getByTestId('menu-lateral');
  }

  itemMenu(rota: string) {
    return this.page.getByTestId(`menu-${rota}`);
  }

  navegacaoInferior() {
    return this.page.getByTestId('navegacao-inferior');
  }

  aba(rota: string) {
    return this.page.getByTestId(`nav-${rota}`);
  }

  botaoNovoLancamento() {
    return this.page.getByTestId('btn-novo-lancamento');
  }

  botaoMais() {
    return this.page.getByTestId('nav-mais');
  }

  menuMais() {
    return this.page.getByRole('menu');
  }

  itemMais(rota: string) {
    return this.page.getByTestId(`nav-mais-${rota}`);
  }

  async abrirMais() {
    await this.botaoMais().click();
  }
}
