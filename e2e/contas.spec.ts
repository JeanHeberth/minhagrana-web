import { expect, test } from './support/fixtures';
import { brl } from './support/moeda';

/**
 * MG-52 [QA-E2E] QA-FE-06: tela de contas (T09) do card MG-51 (HU-08).
 * Cada teste usa um usuário sintético próprio, criado e removido pela API.
 */
test.describe('MG-52 / Tela de contas (T09)', () => {
  test('MG-125 / TS-009 apresenta o resumo e os cartões de conta do T09', async ({
    api,
    page,
    contasPage,
  }, testInfo) => {
    const mobile = testInfo.project.use.isMobile;
    await page.setViewportSize(mobile ? { width: 390, height: 844 } : { width: 1440, height: 900 });
    await api.criarConta('Corrente QA', 100);
    const nome = 'Cartão QA';
    await api.criarConta(nome, -250, 'CARTAO_CREDITO');
    await contasPage.abrir();

    await expect(contasPage.resumo).toContainText('Saldo total das contas');
    await expect(contasPage.resumo).toHaveCSS('background-color', 'rgb(0, 56, 38)');
    await expect(contasPage.saldoTotal).toHaveText(brl(-150));
    await expect(contasPage.saldoTotal).toHaveCSS('color', 'rgb(255, 218, 214)');
    await expect(contasPage.filtroArquivadas).toBeVisible();
    await contasPage.filtroArquivadas.focus();
    await contasPage.filtroArquivadas.press('Space');
    await expect(contasPage.filtroArquivadas).toBeChecked();

    const cartao = contasPage.cartao(nome);
    await expect(cartao.getByText('Saldo atual', { exact: true })).toBeVisible();
    await expect(cartao).toHaveCSS('background-color', 'rgb(255, 255, 255)');
    await expect(cartao).toHaveCSS('border-top-width', '1px');
    await expect(cartao.getByRole('button')).toHaveCount(1);
    const saldo = contasPage.saldoDoCartao(nome);
    await expect(saldo).toHaveText(brl(-250));
    await expect(saldo).toHaveCSS('font-weight', '700');
    await expect(saldo).toHaveCSS('color', 'rgb(185, 29, 32)');

    const corrente = await contasPage.cartao('Corrente QA').boundingBox();
    const negativo = await cartao.boundingBox();
    expect(corrente).not.toBeNull();
    expect(negativo).not.toBeNull();
    if (mobile) {
      expect(corrente!.x).toBeCloseTo(negativo!.x);
      expect(corrente!.y).not.toBe(negativo!.y);
    } else {
      expect(corrente!.y).toBeCloseTo(negativo!.y);
      expect(corrente!.x).not.toBe(negativo!.x);
    }
  });

  test('MG-125 permite usar e fechar o menu de ações pelo teclado', async ({
    api,
    page,
    contasPage,
  }) => {
    const nome = 'Conta QA';
    await api.criarConta(nome, 100);
    await contasPage.abrir();

    const botao = contasPage.botaoMenu(nome);
    const menu = contasPage.menu(nome);
    const editar = menu.getByRole('menuitem', { name: 'Editar', exact: true });
    await botao.focus();
    await botao.press('Enter');
    await expect(editar).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('menuitem', { name: 'Arquivar', exact: true })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(botao).toBeFocused();

    await botao.press('Space');
    await expect(editar).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(contasPage.inputNome).toBeFocused();
    await contasPage.form.getByTestId('btn-cancelar-conta').click();
    await expect(botao).toBeFocused();
  });

  test('MG-129 revela o formulário Nova conta e foca Nome em uma janela estreita', async ({
    api,
    page,
    contasPage,
  }) => {
    await page.setViewportSize({ width: 500, height: 683 });
    for (let numero = 1; numero <= 6; numero++) {
      await api.criarConta(`Conta QA ${numero}`, 0);
    }
    await contasPage.abrir();
    await expect(contasPage.cartoes()).toHaveCount(6);

    await contasPage.abrirNova();

    await expect(contasPage.inputNome).toBeFocused();
    await expect(contasPage.inputNome).toBeInViewport();
  });

  test('MG-52 / TS-001 Criar conta com formulário válido mostra o cartão com o saldo', async ({
    contasPage,
  }) => {
    await contasPage.abrir();
    await contasPage.abrirNovaPeloEstadoVazio();
    await contasPage.preencher({ nome: 'Banco QA', tipo: 'CORRENTE', saldoDigitado: '150000' });
    await contasPage.salvar();

    await expect(contasPage.cartao('Banco QA')).toBeVisible();
    await expect(contasPage.cartao('Banco QA')).toContainText('Conta corrente');
    await expect(contasPage.saldoDoCartao('Banco QA')).toHaveText(brl(1500));
    await expect(contasPage.saldoTotal).toHaveText(brl(1500));
  });

  test('MG-52 / TS-002 Editar conta atualiza os dados', async ({ api, contasPage }) => {
    const conta = await api.criarConta('Carteira QA', 100, 'CARTEIRA');
    await contasPage.abrir();

    await contasPage.editar('Carteira QA', {
      nome: 'Poupança QA',
      tipo: 'POUPANCA',
      saldoDigitado: '25050',
    });

    await expect(contasPage.form).toBeHidden();
    await expect(contasPage.cartao('Carteira QA')).toHaveCount(0);
    await expect(contasPage.cartao('Poupança QA')).toContainText('Poupança');
    await expect(contasPage.saldoDoCartao('Poupança QA')).toHaveText(brl(250.5));

    const atualizada = await (await api.buscarConta(conta.id)).json();
    expect(atualizada).toMatchObject({
      nome: 'Poupança QA',
      tipo: 'POUPANCA',
      saldoInicial: 250.5,
    });
  });

  test('MG-52 / TS-003 Arquivar e desarquivar com o filtro "mostrar arquivadas"', async ({
    api,
    contasPage,
  }) => {
    await api.criarConta('Ativa QA', 10);
    await api.criarConta('Arquivável QA', 20);
    await contasPage.abrir();

    await contasPage.arquivar('Arquivável QA');
    await expect(contasPage.cartao('Arquivável QA')).toHaveCount(0);
    await expect(contasPage.cartao('Ativa QA')).toBeVisible();

    await contasPage.mostrarArquivadas(true);
    await expect(contasPage.cartao('Arquivável QA')).toContainText('Arquivada');

    await contasPage.desarquivar('Arquivável QA');
    await expect(contasPage.cartao('Arquivável QA')).not.toContainText('Arquivada');

    await contasPage.mostrarArquivadas(false);
    await expect(contasPage.cartao('Arquivável QA')).toBeVisible();
  });

  test('MG-124 / TS-001 e TS-002 criam e editam saldo negativo digitado', async ({
    api,
    contasPage,
  }) => {
    const nome = 'Cartão negativo QA';
    await contasPage.abrir();
    await contasPage.criar({ nome, tipo: 'CARTAO_CREDITO', saldoDigitado: '-25000' });
    await expect(contasPage.saldoDoCartao(nome)).toHaveText(brl(-250));
    await expect(contasPage.saldoTotal).toHaveText(brl(-250));
    const [conta] = await api.listarContas();
    expect(conta.saldoInicial).toBe(-250);

    await contasPage.editar(nome, { saldoDigitado: '-30000' });
    await expect(contasPage.form).toBeHidden();
    await expect(contasPage.saldoDoCartao(nome)).toHaveText(brl(-300));
    await expect(contasPage.saldoTotal).toHaveText(brl(-300));
    const atualizada = await (await api.buscarConta(conta.id)).json();
    expect(atualizada.saldoInicial).toBe(-300);
  });

  test('MG-124 alterna o sinal com um botão acessível sem digitar o sinal', async ({
    page,
    contasPage,
  }) => {
    const nome = 'Cartão com botão de sinal QA';
    await contasPage.abrir();
    await contasPage.abrirNova();
    await contasPage.preencher({ nome, tipo: 'CARTAO_CREDITO', saldoDigitado: '25000' });

    const saldo = page.getByRole('textbox', { name: 'Saldo inicial' });
    const sinal = page.getByRole('button', { name: 'Saldo negativo' });
    await expect(saldo).toHaveAttribute('inputmode', 'numeric');
    await saldo.press('Tab');
    await expect(sinal).toBeFocused();
    await page.keyboard.press('Space');
    await expect(sinal).toHaveAttribute('aria-pressed', 'true');
    await expect(saldo).toHaveValue(brl(-250));
    await contasPage.salvar();
    await expect(contasPage.saldoDoCartao(nome)).toHaveText(brl(-250));
  });

  test('MG-52 / TS-004 Excluir conta com lançamentos mostra o aviso e a opção de arquivar', async ({
    api,
    contasPage,
  }) => {
    const conta = await api.criarConta('Com lançamentos QA', 500);
    await api.criarDespesa(conta.id, 50);
    await contasPage.abrir();

    await contasPage.pedirExclusao('Com lançamentos QA');
    await contasPage.confirmarExclusao();

    await expect(contasPage.avisoConflito).toContainText(
      'A conta Com lançamentos QA tem lançamentos e não pode ser excluída',
    );
    await expect(contasPage.cartao('Com lançamentos QA')).toBeVisible();

    await contasPage.arquivarPeloAvisoDeConflito();
    await expect(contasPage.avisoConflito).toBeHidden();
    await expect(contasPage.cartao('Com lançamentos QA')).toHaveCount(0);
    const arquivada = await (await api.buscarConta(conta.id)).json();
    expect(arquivada.arquivada).toBe(true);
  });

  test('MG-52 / TS-005 Saldo total soma só as contas não arquivadas, com e sem o filtro', async ({
    api,
    contasPage,
  }) => {
    await api.criarConta('Corrente QA', 1000.1);
    await api.criarConta('Cartão QA', -250.35, 'CARTAO_CREDITO');
    const arquivada = await api.criarConta('Antiga QA', 9999);
    await api.arquivarConta(arquivada.id);

    const ativas = await api.listarContas(false);
    const somaApi = ativas.reduce((soma, c) => soma + Math.round(c.saldoAtual * 100), 0) / 100;
    expect(somaApi).toBe(749.75);

    await contasPage.abrir();
    await expect(contasPage.cartoes()).toHaveCount(2);
    await expect(contasPage.saldoTotal).toHaveText(brl(somaApi));

    await contasPage.mostrarArquivadas(true);
    await expect(contasPage.cartoes()).toHaveCount(3);
    await expect(contasPage.saldoTotal).toHaveText(brl(somaApi));
  });

  test('MG-52 / TS-006 Excluir sem lançamentos pede confirmação; arquivar e desarquivar não', async ({
    api,
    page,
    contasPage,
  }) => {
    const conta = await api.criarConta('Excluível QA', 0);
    await contasPage.abrir();

    await contasPage.pedirExclusao('Excluível QA');
    await expect(contasPage.dialogoExclusao).toContainText('Excluível QA');
    await contasPage.cancelarExclusao();
    await expect(contasPage.cartao('Excluível QA')).toBeVisible();
    await expect(contasPage.botaoMenu('Excluível QA')).toBeFocused();

    await contasPage.arquivar('Excluível QA');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await contasPage.mostrarArquivadas(true);
    await contasPage.desarquivar('Excluível QA');
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(contasPage.cartao('Excluível QA')).not.toContainText('Arquivada');

    const exclusao = page.waitForResponse(
      (r) => r.request().method() === 'DELETE' && r.url().endsWith(`/contas/${conta.id}`),
    );
    await contasPage.pedirExclusao('Excluível QA');
    await contasPage.confirmarExclusao();
    expect((await exclusao).status()).toBe(204);
    await expect(contasPage.cartao('Excluível QA')).toHaveCount(0);
    expect((await api.buscarConta(conta.id)).status()).toBe(404);
  });

  test('MG-52 / TS-007 Nome duplicado mostra a mensagem no campo nome ao criar e ao editar', async ({
    api,
    contasPage,
  }) => {
    await api.criarConta('Repetida QA', 10);
    await api.criarConta('Outra QA', 20);
    await contasPage.abrir();

    await contasPage.abrirNova();
    await contasPage.preencher({ nome: 'Repetida QA', saldoDigitado: '100' });
    await contasPage.salvar();
    await expect(contasPage.erroNome).toHaveText('Já existe uma conta com este nome.');
    await expect(contasPage.form).toBeVisible();
    await contasPage.form.getByTestId('btn-cancelar-conta').click();

    await contasPage.editar('Outra QA', { nome: 'Repetida QA' });
    await expect(contasPage.erroNome).toHaveText('Já existe uma conta com este nome.');
    await expect(contasPage.form).toBeVisible();
    expect((await api.listarContas()).map((c) => c.nome).sort()).toEqual([
      'Outra QA',
      'Repetida QA',
    ]);
  });

  test('MG-52 / TS-008 Usuário sem contas vê o estado vazio e cria a primeira conta', async ({
    contasPage,
  }) => {
    await contasPage.abrir();
    await expect(contasPage.estadoVazio).toBeVisible();
    await expect(contasPage.cartoes()).toHaveCount(0);

    await contasPage.abrirNovaPeloEstadoVazio();
    await contasPage.preencher({ nome: 'Primeira QA', saldoDigitado: '1' });
    await contasPage.salvar();

    await expect(contasPage.estadoVazio).toBeHidden();
    await expect(contasPage.cartao('Primeira QA')).toBeVisible();
    await expect(contasPage.saldoDoCartao('Primeira QA')).toHaveText(brl(0.01));
  });
});
