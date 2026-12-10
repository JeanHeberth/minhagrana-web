import { Locator, Page, expect } from '@playwright/test';
import { TipoConta } from '../support/api-qa';

export interface DadosConta {
  nome: string;
  /** Só os dígitos, em centavos, como o usuário digita na máscara (ex.: "150000" = R$ 1.500,00). */
  saldoDigitado: string;
  tipo?: TipoConta;
  cor?: string;
}

/** Tela T09 (/contas). */
export class ContasPage {
  readonly saldoTotal: Locator;
  readonly filtroArquivadas: Locator;
  readonly form: Locator;
  readonly inputNome: Locator;
  readonly erroNome: Locator;
  readonly dialogoExclusao: Locator;
  readonly avisoConflito: Locator;
  readonly estadoVazio: Locator;

  constructor(private readonly page: Page) {
    this.saldoTotal = page.getByTestId('saldo-total');
    this.filtroArquivadas = page.getByTestId('filtro-arquivadas').getByRole('checkbox');
    this.form = page.getByTestId('form-conta');
    this.inputNome = page.getByTestId('input-nome-conta');
    this.erroNome = page.getByTestId('erro-nome-conta');
    this.dialogoExclusao = page.getByTestId('dialogo-confirmar-exclusao');
    this.avisoConflito = page.getByTestId('aviso-conflito-exclusao');
    this.estadoVazio = page.getByTestId('contas-vazio');
  }

  async abrir() {
    await this.page.goto('/contas');
    await expect(this.page.getByTestId('pagina-contas')).toBeVisible();
    await expect(this.page.getByTestId('contas-carregando')).toHaveCount(0);
  }

  cartoes(): Locator {
    return this.page.locator('[data-testid^="cartao-conta-"]');
  }

  cartao(nome: string): Locator {
    return this.cartoes().filter({
      has: this.page.getByRole('heading', { name: nome, exact: true }),
    });
  }

  saldoDoCartao(nome: string): Locator {
    return this.cartao(nome).locator('[data-testid^="saldo-conta-"]');
  }

  async abrirNova() {
    await this.page.getByTestId('btn-nova-conta').click();
    await expect(this.form).toBeVisible();
  }

  async abrirNovaPeloEstadoVazio() {
    await this.page.getByTestId('btn-nova-conta-vazio').click();
    await expect(this.form).toBeVisible();
  }

  async preencher(dados: Partial<DadosConta>) {
    if (dados.nome !== undefined) await this.inputNome.fill(dados.nome);
    if (dados.tipo) await this.page.getByTestId('select-tipo-conta').selectOption(dados.tipo);
    if (dados.saldoDigitado !== undefined) {
      const saldo = this.page.getByTestId('input-saldo-inicial');
      await saldo.fill('');
      await saldo.pressSequentially(dados.saldoDigitado);
    }
    if (dados.cor) await this.page.getByTestId('input-cor-conta').fill(dados.cor);
  }

  async salvar() {
    await this.page.getByTestId('btn-salvar-conta').click();
  }

  async criar(dados: DadosConta) {
    await this.abrirNova();
    await this.preencher(dados);
    await this.salvar();
    await expect(this.form).toBeHidden();
  }

  async editar(nomeAtual: string, dados: Partial<DadosConta>) {
    await this.cartao(nomeAtual)
      .getByRole('button', { name: `Editar ${nomeAtual}` })
      .click();
    await expect(this.form).toBeVisible();
    await this.preencher(dados);
    await this.salvar();
  }

  async arquivar(nome: string) {
    await this.cartao(nome)
      .getByRole('button', { name: `Arquivar ${nome}` })
      .click();
  }

  async desarquivar(nome: string) {
    await this.cartao(nome)
      .getByRole('button', { name: `Desarquivar ${nome}` })
      .click();
  }

  async pedirExclusao(nome: string) {
    await this.cartao(nome)
      .getByRole('button', { name: `Excluir ${nome}` })
      .click();
    await expect(this.dialogoExclusao).toBeVisible();
  }

  async cancelarExclusao() {
    await this.page.getByTestId('btn-cancelar-exclusao-conta').click();
    await expect(this.dialogoExclusao).toBeHidden();
  }

  async confirmarExclusao() {
    await this.page.getByTestId('btn-confirmar-exclusao-conta').click();
    await expect(this.dialogoExclusao).toBeHidden();
  }

  async arquivarPeloAvisoDeConflito() {
    await this.page.getByTestId('btn-arquivar-no-conflito').click();
  }

  async mostrarArquivadas(marcar: boolean) {
    await this.filtroArquivadas.setChecked(marcar);
  }
}
