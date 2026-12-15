import { Locator, Page, expect } from '@playwright/test';

/** Tela de lançamentos (/lancamentos): lista, diálogo de novo lançamento e de exclusão. */
export class LancamentosPage {
  readonly dialogo: Locator;
  readonly checkParcelado: Locator;
  readonly inputParcelas: Locator;
  readonly erroParcelas: Locator;
  readonly previa: Locator;
  readonly erroDescricao: Locator;
  readonly erroValor: Locator;
  readonly dialogoExclusao: Locator;
  readonly grupoEscopo: Locator;
  readonly aviso: Locator;
  readonly radios: Locator;
  readonly mesAtual: Locator;

  constructor(private readonly page: Page) {
    this.dialogo = page.getByTestId('dialogo-lancamento');
    this.checkParcelado = page.getByTestId('check-parcelado-lancamento');
    this.inputParcelas = page.getByTestId('input-parcelas-lancamento');
    this.erroParcelas = page.getByTestId('erro-parcelas-lancamento');
    this.previa = page.getByTestId('previa-parcelas-lancamento');
    this.erroDescricao = page.getByTestId('erro-descricao-lancamento');
    this.erroValor = page.getByTestId('erro-valor-lancamento');
    this.dialogoExclusao = page.getByTestId('dialogo-excluir-lancamento');
    this.grupoEscopo = page.getByTestId('grupo-escopo-exclusao');
    this.radios = page.locator('[data-testid^="radio-escopo-"]');
    this.aviso = page.getByTestId('lancamento-atualizado');
    this.mesAtual = page.getByTestId('mes-atual');
  }

  /** Executa a ação e devolve a resposta da requisição com o método e a URL indicados. */
  private async esperarResposta(metodo: string, url: RegExp, acao: () => Promise<void>) {
    const [resposta] = await Promise.all([
      this.page.waitForResponse((r) => r.request().method() === metodo && url.test(r.url())),
      acao(),
    ]);
    return resposta;
  }

  async abrir() {
    await this.page.goto('/lancamentos');
    await expect(this.page.getByTestId('pagina-lancamentos')).toBeVisible();
    await expect(this.page.getByTestId('lancamentos-carregando')).toHaveCount(0);
  }

  async abrirNovo() {
    await this.page.getByTestId('btn-novo-lancamento-pagina').click();
    await expect(this.dialogo).toBeVisible();
    await expect(this.page.getByTestId('lancamento-carregando')).toHaveCount(0);
    await expect(
      this.page.getByTestId('select-conta-lancamento').locator('option'),
    ).not.toHaveCount(1);
  }

  /** Valor em reais como a máscara espera: dígitos em centavos. */
  async preencher(dados: { valorCentavos?: string; descricao?: string }) {
    if (dados.valorCentavos !== undefined) {
      const valor = this.page.getByTestId('input-valor-lancamento');
      await valor.fill('');
      await valor.pressSequentially(dados.valorCentavos);
    }
    if (dados.descricao !== undefined) {
      await this.page.getByTestId('input-descricao-lancamento').fill(dados.descricao);
    }
    await this.page.getByTestId('select-conta-lancamento').selectOption({ index: 1 });
    await this.page.getByTestId('select-categoria-lancamento').selectOption({ index: 1 });
  }

  async marcarPago(ligado: boolean) {
    const botao = this.page.getByTestId('check-pago-lancamento').getByRole('switch');
    if ((await botao.isChecked()) !== ligado) await botao.click();
  }

  async marcarParcelado(ligado: boolean) {
    const botao = this.checkParcelado.getByRole('switch');
    if ((await botao.isChecked()) !== ligado) await botao.click();
  }

  async informarParcelas(texto: string) {
    await this.inputParcelas.fill(texto);
  }

  async salvar() {
    await this.page.getByTestId('btn-salvar-lancamento').click();
  }

  /** Salva e devolve a resposta do POST /lancamentos (ou null se nenhuma requisição saiu). */
  async salvarEEsperarPost() {
    return this.esperarResposta('POST', /\/lancamentos$/, () => this.salvar());
  }

  linha(descricao: string): Locator {
    return this.page
      .locator(
        '[data-testid^="lancamento-"]:not([data-testid="lancamento-registrado"]):not([data-testid="lancamento-atualizado"]):not([data-testid="lancamento-carregando"])',
      )
      .filter({ hasText: descricao });
  }

  async proximoMes() {
    await this.page.getByTestId('btn-mes-proximo').click();
  }

  async mesAnterior() {
    await this.page.getByTestId('btn-mes-anterior').click();
  }

  async pedirExclusao(descricao: string) {
    await this.linha(descricao).first().locator('[data-testid^="btn-excluir-"]').click();
    await expect(this.dialogoExclusao).toBeVisible();
  }

  /** Clica no input interno do mat-radio-button (o testid fica no host). */
  async escolherEscopo(escopo: 'esta' | 'futuras' | 'todas') {
    await this.radioEscopo(escopo).check({ force: true });
  }

  radioEscopo(escopo: 'esta' | 'futuras' | 'todas'): Locator {
    return this.page.getByTestId(`radio-escopo-${escopo}`).locator('input[type="radio"]');
  }

  async confirmarExclusao() {
    return this.esperarResposta('DELETE', /\/lancamentos\//, () =>
      this.page.getByTestId('btn-confirmar-exclusao-lancamento').click(),
    );
  }

  async cancelarExclusao() {
    await this.page.getByTestId('btn-cancelar-exclusao-lancamento').click();
    await expect(this.dialogoExclusao).toBeHidden();
  }

  async abrirEdicao(descricao: string) {
    await this.linha(descricao).first().locator('[data-testid^="btn-editar-"]').click();
    await expect(this.dialogo).toBeVisible();
  }
}
