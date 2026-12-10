import { Locator, Page, expect } from '@playwright/test';
import { TipoConta } from '../support/api-qa';

export interface DadosConta {
  nome: string;
  /** Dígitos em centavos com sinal inicial opcional (ex.: "-25000" = -R$ 250,00). */
  saldoDigitado: string;
  tipo?: TipoConta;
  cor?: string;
}

/** Tela T09 (/contas). */
export class ContasPage {
  readonly resumo: Locator;
  readonly saldoTotal: Locator;
  readonly filtroArquivadas: Locator;
  readonly form: Locator;
  readonly inputNome: Locator;
  readonly erroNome: Locator;
  readonly dialogoExclusao: Locator;
  readonly avisoConflito: Locator;
  readonly estadoVazio: Locator;

  constructor(private readonly page: Page) {
    this.resumo = page.getByTestId('resumo-contas');
    this.saldoTotal = page.getByTestId('saldo-total');
    this.filtroArquivadas = this.resumo.getByRole('checkbox', { name: 'Mostrar arquivadas' });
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

  botaoMenu(nome: string): Locator {
    return this.cartao(nome).getByRole('button', { name: `Ações de ${nome}`, exact: true });
  }

  menu(nome: string): Locator {
    return this.page.getByRole('menu', { name: `Ações de ${nome}`, exact: true });
  }

  private async acionarMenu(nome: string, acao: string) {
    await this.botaoMenu(nome).click();
    await this.menu(nome).getByRole('menuitem', { name: acao, exact: true }).click();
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
    await this.acionarMenu(nomeAtual, 'Editar');
    await expect(this.form).toBeVisible();
    await this.preencher(dados);
    await this.salvar();
  }

  async arquivar(nome: string) {
    await this.acionarMenu(nome, 'Arquivar');
  }

  async desarquivar(nome: string) {
    await this.acionarMenu(nome, 'Desarquivar');
  }

  async pedirExclusao(nome: string) {
    await this.acionarMenu(nome, 'Excluir');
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
