import type { Page, TestInfo } from '@playwright/test';
import { expect, test } from './support/fixtures';
import { registrarEvidencia } from './support/evidencia';
import type { ApiQa } from './support/api-qa';
import type { LancamentosPage } from './pages/lancamentos-page';

/**
 * MG-76 [QA-E2E] QA-FE-12: parcelamento e exclusão de parcelas pela interface (FE-12 / MG-75, HU-14).
 * Cada teste usa um usuário sintético próprio, criado e removido pela API.
 */
const CARD = 'MG-76';

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Lançamentos do usuário, num intervalo largo, cuja descrição começa com o prefixo. */
async function listarPorPrefixo(api: ApiQa, prefixo: string) {
  const hoje = new Date();
  const inicio = iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const fim = iso(new Date(hoje.getFullYear() + 5, 0, 1));
  return (await api.listarLancamentos(inicio, fim)).filter((l) => l.descricao.startsWith(prefixo));
}

/** Evidência do cenário: print da tela mais a linha no index.csv. */
function evidenciar(page: Page, testInfo: TestInfo, ts: string) {
  return (caso: string, titulo: string) =>
    registrarEvidencia(page, testInfo, CARD, ts, caso, titulo);
}

/** Cria a conta, abre o diálogo de novo lançamento e preenche valor e descrição. */
async function abrirNovoPreenchido(
  api: ApiQa,
  lancamentosPage: LancamentosPage,
  valorCentavos: string,
  descricao: string,
) {
  await api.criarConta('Corrente QA', 100);
  await lancamentosPage.abrir();
  await lancamentosPage.abrirNovo();
  await lancamentosPage.preencher({ valorCentavos, descricao });
}

/** Salva um parcelado já preenchido e espera o 400 apontado em um campo do diálogo. */
async function esperarErro400(
  lancamentosPage: LancamentosPage,
  campo: 'erroDescricao' | 'erroValor',
) {
  const resposta = await lancamentosPage.salvarEEsperarPost();
  expect(resposta.status()).toBe(400);
  await expect(lancamentosPage[campo]).toBeVisible();
  await expect(lancamentosPage[campo]).not.toBeEmpty();
  await expect(lancamentosPage.dialogo).toBeVisible();
}

test.describe('MG-76 / Parcelamento no formulário (T07)', () => {
  test('MG-76 / TS-001 C01 parcelado desligado cria lançamento simples, sem parcelas', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    await abrirNovoPreenchido(api, lancamentosPage, '10000', 'Compra simples QA');
    await expect(lancamentosPage.checkParcelado).toBeVisible();
    await expect(lancamentosPage.inputParcelas).toHaveCount(0);
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(201);
    expect(resposta.request().postDataJSON()).not.toHaveProperty('parcelas');
    await expect(lancamentosPage.linha('Compra simples QA')).toHaveCount(1);
    const itens = await listarPorPrefixo(api, 'Compra simples QA');
    expect(itens).toHaveLength(1);
    expect(itens[0].parcelamento ?? null).toBeNull();
    await evidenciar(
      page,
      testInfo,
      'TS-001',
    )('C01', 'Parcelado desligado cria lançamento simples');
  });

  test('MG-76 / TS-001 C02 3 parcelas de R$ 100,00 mostram a prévia e as parcelas mês a mês', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const evidencia = evidenciar(page, testInfo, 'TS-001');
    await abrirNovoPreenchido(api, lancamentosPage, '10000', 'Notebook QA');
    await lancamentosPage.marcarPago(true);
    await lancamentosPage.marcarParcelado(true);
    await lancamentosPage.informarParcelas('3');
    await expect(lancamentosPage.previa).toContainText('3x de R$ 33,33 (a última de R$ 33,34)');
    await evidencia('C02a', 'Prévia 3x de R$ 33,33 (a última de R$ 33,34)');
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(201);
    expect(resposta.request().postDataJSON()).toMatchObject({ parcelas: 3, pago: true });

    for (const n of [1, 2, 3]) {
      await expect(lancamentosPage.linha(`Notebook QA (${n}/3)`)).toHaveCount(1);
      if (n < 3) await lancamentosPage.proximoMes();
    }
    await evidencia('C02b', 'Parcela (3/3) no terceiro mês da lista');

    const parcelas = await listarPorPrefixo(api, 'Notebook QA');
    expect(parcelas.map((p) => p.descricao)).toEqual([
      'Notebook QA (1/3)',
      'Notebook QA (2/3)',
      'Notebook QA (3/3)',
    ]);
    expect(parcelas.map((p) => p.valor)).toEqual([33.33, 33.33, 33.34]);
    expect(parcelas.map((p) => p.pago)).toEqual([true, false, false]);
    const meses = parcelas.map((p) => Number(p.data.slice(0, 4)) * 12 + Number(p.data.slice(5, 7)));
    expect(meses[1] - meses[0]).toBe(1);
    expect(meses[2] - meses[1]).toBe(1);
  });

  test('MG-76 / TS-001 C03 parcelas inválidas não chamam a API e mostram a mensagem', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const posts: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/lancamentos$/.test(r.url())) posts.push(r.url());
    });
    await abrirNovoPreenchido(api, lancamentosPage, '10000', 'Parcelas inválidas QA');
    await lancamentosPage.marcarParcelado(true);
    for (const valor of ['1', '49', '', '2.5']) {
      await test.step(`parcelas "${valor}"`, async () => {
        await lancamentosPage.informarParcelas(valor);
        await lancamentosPage.salvar();
        await expect(lancamentosPage.erroParcelas).toHaveText('Informe de 2 a 48 parcelas.');
      });
    }
    expect(posts).toHaveLength(0);
    await evidenciar(
      page,
      testInfo,
      'TS-001',
    )('C03', 'Parcelas inválidas: Informe de 2 a 48 parcelas.');
  });

  const erros400 = [
    {
      caso: 'C04',
      titulo: 'descrição que passa de 120 caracteres com o sufixo mostra o 400 na descrição',
      valorCentavos: '10000',
      descricao: 'D'.repeat(118),
      campo: 'erroDescricao' as const,
      evidencia: 'Descrição + sufixo > 120: 400 no campo descrição',
    },
    {
      caso: 'C05',
      titulo: 'valor menor que N centavos mostra o 400 no valor',
      valorCentavos: '2',
      descricao: 'Valor mínimo QA',
      campo: 'erroValor' as const,
      evidencia: 'Valor < N centavos: 400 no campo valor',
    },
  ];

  for (const e of erros400) {
    test(`MG-76 / TS-001 ${e.caso} ${e.titulo}`, async ({
      api,
      page,
      lancamentosPage,
    }, testInfo) => {
      await abrirNovoPreenchido(api, lancamentosPage, e.valorCentavos, e.descricao);
      await lancamentosPage.marcarParcelado(true);
      await lancamentosPage.informarParcelas('3');
      await esperarErro400(lancamentosPage, e.campo);
      await evidenciar(page, testInfo, 'TS-001')(e.caso, e.evidencia);
    });
  }

  test('MG-76 / TS-001 C06 editar lançamento não mostra Parcelado', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const conta = await api.criarConta('Corrente QA', 100);
    await api.criarDespesaDescrita(conta.id, 'Edição QA', 10, iso(new Date()));
    await lancamentosPage.abrir();
    await lancamentosPage.abrirEdicao('Edição QA');
    await expect(lancamentosPage.checkParcelado).toHaveCount(0);
    await expect(lancamentosPage.inputParcelas).toHaveCount(0);
    await evidenciar(page, testInfo, 'TS-001')('C06', 'Edição sem a opção Parcelado');
  });
});

test.describe('MG-76 / Escopo ao excluir parcela', () => {
  const casos = [
    {
      escopo: 'esta' as const,
      restantes: ['Geladeira QA (1/3)', 'Geladeira QA (3/3)'],
      caso: 'C07a',
    },
    { escopo: 'futuras' as const, restantes: ['Geladeira QA (1/3)'], caso: 'C07b' },
    { escopo: 'todas' as const, restantes: [] as string[], caso: 'C07c' },
  ];

  for (const c of casos) {
    test(`MG-76 / TS-002 ${c.caso} excluir a parcela 2 com escopo ${c.escopo.toUpperCase()}`, async ({
      api,
      page,
      lancamentosPage,
    }, testInfo) => {
      const evidencia = evidenciar(page, testInfo, 'TS-002');
      const conta = await api.criarConta('Corrente QA', 100);
      await api.criarParcelado(conta.id, 'Geladeira QA', 300, 3, iso(new Date()));
      await lancamentosPage.abrir();
      await lancamentosPage.proximoMes();
      await lancamentosPage.pedirExclusao('Geladeira QA (2/3)');
      await expect(lancamentosPage.grupoEscopo).toBeVisible();
      await expect(lancamentosPage.radios).toHaveCount(3);
      await expect(lancamentosPage.radioEscopo('esta')).toBeChecked();
      await lancamentosPage.escolherEscopo(c.escopo);
      await expect(lancamentosPage.radioEscopo(c.escopo)).toBeChecked();
      await evidencia(c.caso, `Diálogo de exclusão com escopo ${c.escopo}`);
      const resposta = await lancamentosPage.confirmarExclusao();
      expect(resposta.status()).toBe(204);
      expect(resposta.url()).toContain(`escopo=${c.escopo.toUpperCase()}`);
      await expect(lancamentosPage.aviso).toBeVisible();
      const restantes = (await listarPorPrefixo(api, 'Geladeira QA')).map((l) => l.descricao);
      expect(restantes).toEqual(c.restantes);
      await evidencia(`${c.caso}-resultado`, `Resultado após excluir (${c.escopo})`);
    });
  }

  test('MG-76 / TS-002 C08 excluir lançamento comum ou transferência não mostra escopo', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const origem = await api.criarConta('Corrente QA', 1000);
    const destino = await api.criarConta('Poupança QA', 0, 'POUPANCA');
    await api.criarDespesaDescrita(origem.id, 'Comum QA', 10, iso(new Date()));
    await api.criarTransferencia(origem.id, destino.id, 50, iso(new Date()));
    await lancamentosPage.abrir();
    await lancamentosPage.pedirExclusao('Comum QA');
    await expect(lancamentosPage.grupoEscopo).toHaveCount(0);
    await lancamentosPage.cancelarExclusao();
    await lancamentosPage.pedirExclusao('Transferência QA');
    await expect(lancamentosPage.grupoEscopo).toHaveCount(0);
    await expect(page.getByTestId('aviso-exclusao-transferencia')).toBeVisible();
    await evidenciar(
      page,
      testInfo,
      'TS-002',
    )('C08', 'Transferência e lançamento comum sem escopo');
  });

  test('MG-76 / TS-002 C09 cancelar a exclusão não chama a API', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const conta = await api.criarConta('Corrente QA', 100);
    await api.criarParcelado(conta.id, 'Sofá QA', 300, 3, iso(new Date()));
    const deletes: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'DELETE') deletes.push(r.url());
    });
    await lancamentosPage.abrir();
    await lancamentosPage.pedirExclusao('Sofá QA (1/3)');
    await lancamentosPage.escolherEscopo('todas');
    await lancamentosPage.cancelarExclusao();
    expect(deletes).toHaveLength(0);
    await expect(lancamentosPage.linha('Sofá QA (1/3)')).toHaveCount(1);
    expect(await listarPorPrefixo(api, 'Sofá QA')).toHaveLength(3);
    await evidenciar(page, testInfo, 'TS-002')('C09', 'Cancelar não exclui nem chama a API');
  });

  test('MG-76 / TS-002 C10 layout do diálogo e foco por teclado nos radios', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    const conta = await api.criarConta('Corrente QA', 100);
    await api.criarParcelado(conta.id, 'Mesa QA', 300, 3, iso(new Date()));
    await lancamentosPage.abrir();
    await lancamentosPage.pedirExclusao('Mesa QA (1/3)');
    const caixa = await lancamentosPage.dialogoExclusao.boundingBox();
    const viewport = page.viewportSize()!;
    expect(caixa).not.toBeNull();
    expect(caixa!.x).toBeGreaterThanOrEqual(0);
    expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(viewport.width);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await lancamentosPage.radioEscopo('esta').focus();
    await expect(lancamentosPage.radioEscopo('esta')).toBeFocused();
    for (const escopo of ['futuras', 'todas'] as const) {
      await page.keyboard.press('ArrowDown');
      await expect(lancamentosPage.radioEscopo(escopo)).toBeFocused();
      await expect(lancamentosPage.radioEscopo(escopo)).toBeChecked();
    }
    await evidenciar(page, testInfo, 'TS-002')('C10', 'Layout e foco por teclado nos radios');
  });
});
