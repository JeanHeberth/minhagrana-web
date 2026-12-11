import { Page } from '@playwright/test';

/** Página 404. */
export class NaoEncontradaPage {
  constructor(private readonly page: Page) {}

  conteudo() {
    return this.page.getByTestId('pagina-404');
  }

  linkInicio() {
    return this.page.getByTestId('link-inicio');
  }

  async voltarAoInicio() {
    await this.linkInicio().click();
  }
}
