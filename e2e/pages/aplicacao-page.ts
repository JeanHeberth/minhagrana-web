import { Page, TestInfo } from '@playwright/test';

/** A aplicação como um todo: abertura, endereço, idioma, console e prints. */
export class AplicacaoPage {
  constructor(private readonly page: Page) {}

  async abrir(rota = '/') {
    await this.page.goto(rota);
    await this.page.waitForLoadState('networkidle');
  }

  async recarregar() {
    await this.page.reload();
    await this.page.waitForLoadState('networkidle');
  }

  async redimensionar(largura: number, altura = 800) {
    await this.page.setViewportSize({ width: largura, height: altura });
  }

  caminho(): string {
    return new URL(this.page.url()).pathname;
  }

  idioma() {
    return this.page.locator('html');
  }

  pagina(nome: string) {
    return this.page.getByTestId(`pagina-${nome}`);
  }

  /**
   * Passa a registrar os erros de console e as exceções não tratadas. A lista devolvida é
   * preenchida enquanto o teste roda; cada item traz o endereço que originou o erro.
   */
  coletarErros(): { texto: string; origem: string }[] {
    const erros: { texto: string; origem: string }[] = [];
    this.page.on('console', (mensagem) => {
      if (mensagem.type() === 'error') {
        erros.push({ texto: mensagem.text(), origem: mensagem.location().url });
      }
    });
    this.page.on('pageerror', (erro) => erros.push({ texto: erro.message, origem: '' }));
    return erros;
  }

  /** Print extra de um passo; o print do fim de cada teste é automático. */
  async anexarPrint(testInfo: TestInfo, nome: string) {
    await testInfo.attach(nome, { body: await this.page.screenshot(), contentType: 'image/png' });
  }
}
