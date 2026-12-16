import { AplicacaoPage } from './pages/aplicacao-page';
import { LoginPage } from './pages/login-page';
import { NaoEncontradaPage } from './pages/nao-encontrada-page';
import { ShellPage } from './pages/shell-page';
import { expect, test } from './support/fixtures';
import { USUARIOS_MASSA } from './support/massa.ts';

/**
 * Smoke do front (casos do MG-30), executado no CI pelo MG-107 em 1366 px e Pixel 7.
 * Os IDs são os do card MG-30. A massa (qa1) é criada com `npm run e2e:massa`.
 */
const [qa1] = USUARIOS_MASSA;

const ROTAS_MENU = [
  { item: 'dashboard', caminho: '/', pagina: 'dashboard', rotulo: 'Dashboard' },
  { item: 'lancamentos', caminho: '/lancamentos', pagina: 'lancamentos', rotulo: 'Lançamentos' },
  { item: 'contas', caminho: '/contas', pagina: 'contas', rotulo: 'Contas' },
  { item: 'categorias', caminho: '/categorias', pagina: 'categorias', rotulo: 'Categorias' },
  { item: 'orcamentos', caminho: '/orcamentos', pagina: 'orcamentos', rotulo: 'Orçamentos' },
  { item: 'relatorios', caminho: '/relatorios', pagina: 'relatorios', rotulo: 'Relatórios' },
  { item: 'perfil', caminho: '/perfil', pagina: 'perfil', rotulo: 'Perfil' },
];

const ABAS = [
  { item: 'lancamentos', caminho: '/lancamentos', pagina: 'lancamentos', rotulo: 'Lançamentos' },
  { item: 'contas', caminho: '/contas', pagina: 'contas', rotulo: 'Contas' },
  { item: 'orcamentos', caminho: '/orcamentos', pagina: 'orcamentos', rotulo: 'Orçamentos' },
  { item: 'inicio', caminho: '/', pagina: 'dashboard', rotulo: 'Início' },
];

const ITENS_MAIS = ROTAS_MENU.filter((r) =>
  ['categorias', 'relatorios', 'perfil'].includes(r.item),
);

// Um print por cenário, em cada perfil.
test.use({ screenshot: 'on' });

test.describe('MG-107 / Smoke do MG-30', () => {
  test('MG-30 / TS-001 a aplicação carrega sem erros no console', async ({ page }) => {
    const aplicacao = new AplicacaoPage(page);
    const erros = aplicacao.coletarErros();

    await aplicacao.abrir('/');
    await expect(aplicacao.pagina('login')).toBeVisible();
    // Sem sessão, a guarda tenta o refresh e o navegador registra o 401. Só ele é aceito.
    expect(erros.filter((e) => !e.origem.endsWith('/api/v1/auth/refresh'))).toEqual([]);

    await new LoginPage(page).entrar(qa1.email);
    erros.length = 0;
    await aplicacao.recarregar();
    await expect(aplicacao.pagina('dashboard')).toBeVisible();
    expect(erros).toEqual([]);
  });

  // Sem abrir o navegador no outro perfil, para não gerar print em branco.
  test.describe(() => {
    test.skip(({ isMobile }) => isMobile, 'cenário do perfil de 1366 px');

    test('MG-30 / TS-002 em 1366 px a navegação é pelo menu lateral', async ({ page }) => {
      const aplicacao = new AplicacaoPage(page);
      const shell = new ShellPage(page);
      await new LoginPage(page).entrar(qa1.email);

      for (const { item, caminho, pagina } of [...ROTAS_MENU].reverse()) {
        await shell.itemMenu(item).click();
        await expect(aplicacao.pagina(pagina)).toBeVisible();
        expect(aplicacao.caminho()).toBe(caminho);
        await expect(shell.menuLateral()).toBeVisible();
        await expect(shell.navegacaoInferior()).toHaveCount(0);
      }
    });
  });

  // Sem abrir o navegador no outro perfil, para não gerar print em branco.
  test.describe(() => {
    test.skip(({ isMobile }) => !isMobile, 'cenário do perfil Pixel 7');

    test('MG-30 / TS-003 no Pixel 7 há navegação inferior e botão "+"', async ({ page }) => {
      const aplicacao = new AplicacaoPage(page);
      const shell = new ShellPage(page);
      await new LoginPage(page).entrar(qa1.email);

      for (const { item, caminho, pagina } of ABAS) {
        await shell.aba(item).click();
        await expect(aplicacao.pagina(pagina)).toBeVisible();
        expect(aplicacao.caminho()).toBe(caminho);
        await expect(shell.navegacaoInferior()).toBeVisible();
        await expect(shell.botaoNovoLancamento()).toBeVisible();
        await expect(shell.menuLateral()).toHaveCount(0);
      }

      await shell.botaoNovoLancamento().click();
      await expect(aplicacao.pagina('lancamentos')).toBeVisible();
      expect(aplicacao.caminho()).toBe('/lancamentos');
    });
  });

  test('MG-30 / TS-004 rota inexistente mostra a 404 com link para o início', async ({ page }) => {
    const aplicacao = new AplicacaoPage(page);
    const naoEncontrada = new NaoEncontradaPage(page);
    await new LoginPage(page).entrar(qa1.email);

    await aplicacao.abrir('/nao-existe');
    await expect(naoEncontrada.conteudo()).toContainText('Página não encontrada.');
    await expect(naoEncontrada.linkInicio()).toHaveText('Voltar ao início');
    await aplicacao.anexarPrint(test.info(), 'pagina-404');

    await naoEncontrada.voltarAoInicio();
    await expect(aplicacao.pagina('dashboard')).toBeVisible();
    expect(aplicacao.caminho()).toBe('/');
  });

  test('MG-30 / TS-005 até 600 px navegação inferior; com 601 px menu lateral', async ({
    page,
  }) => {
    const aplicacao = new AplicacaoPage(page);
    const shell = new ShellPage(page);
    await new LoginPage(page).entrar(qa1.email);

    await aplicacao.redimensionar(600);
    await expect(shell.navegacaoInferior()).toBeVisible();
    await expect(shell.botaoNovoLancamento()).toBeVisible();
    await expect(shell.menuLateral()).toHaveCount(0);
    await aplicacao.anexarPrint(test.info(), 'largura-600');

    await aplicacao.redimensionar(601);
    await expect(shell.menuLateral()).toBeVisible();
    await expect(shell.navegacaoInferior()).toHaveCount(0);
  });

  // As telas atuais não exibem datas: dd/MM/aaaa segue coberto só pelo teste unitário do LOCALE_ID.
  test('MG-30 / TS-006 números, moeda e textos fixos seguem o pt-BR', async ({
    api,
    page,
    contasPage,
    isMobile,
  }) => {
    const aplicacao = new AplicacaoPage(page);
    const shell = new ShellPage(page);
    await api.criarConta('Milhar QA', 1234.56);
    await contasPage.abrir();

    await expect(aplicacao.idioma()).toHaveAttribute('lang', 'pt-BR');
    await expect(contasPage.saldoDoCartao('Milhar QA')).toHaveText(/^\s*R\$\s1\.234,56\s*$/);
    await expect(contasPage.saldoTotal).toHaveText(/^\s*R\$\s1\.234,56\s*$/);
    await expect(contasPage.resumo).toContainText('Saldo total das contas');
    for (const { item, rotulo } of isMobile ? ABAS : ROTAS_MENU) {
      await expect(isMobile ? shell.aba(item) : shell.itemMenu(item)).toContainText(rotulo);
    }
  });

  // Sem abrir o navegador no outro perfil, para não gerar print em branco.
  test.describe(() => {
    test.skip(({ isMobile }) => !isMobile, 'a aba "Mais" só existe na navegação inferior');

    test('MG-30 / TS-007 a aba "Mais" leva a Categorias, Relatórios e Perfil', async ({ page }) => {
      const aplicacao = new AplicacaoPage(page);
      const shell = new ShellPage(page);
      await new LoginPage(page).entrar(qa1.email);

      for (const { item, caminho, pagina, rotulo } of ITENS_MAIS) {
        await shell.abrirMais();
        const menu = shell.menuMais();
        await expect(menu.getByRole('menuitem')).toHaveCount(ITENS_MAIS.length + 1);
        await expect(menu.getByRole('menuitem', { name: 'Sair', exact: true })).toBeVisible();
        await expect(shell.itemMais(item)).toContainText(rotulo);
        await aplicacao.anexarPrint(test.info(), `mais-antes-de-${item}`);
        await shell.itemMais(item).click();
        await expect(aplicacao.pagina(pagina)).toBeVisible();
        expect(aplicacao.caminho()).toBe(caminho);
      }
    });
  });
});
