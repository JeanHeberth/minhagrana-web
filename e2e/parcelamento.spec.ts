import { expect, test } from './support/fixtures';
import { registrarEvidencia } from './support/evidencia';

/**
 * MG-76 [QA-E2E] QA-FE-12: parcelamento e exclusão de parcelas pela interface (FE-12 / MG-75, HU-14).
 * Cada teste usa um usuário sintético próprio, criado e removido pela API.
 */
const CARD = 'MG-76';

function iso(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** Primeiro e último dia de um intervalo largo, para listar as parcelas pela API. */
function intervalo() {
  const hoje = new Date();
  return {
    inicio: iso(new Date(hoje.getFullYear(), hoje.getMonth(), 1)),
    fim: iso(new Date(hoje.getFullYear() + 5, 0, 1)),
  };
}

test.describe('MG-76 / Parcelamento no formulário (T07)', () => {
  test('MG-76 / TS-001 C01 parcelado desligado cria lançamento simples, sem parcelas', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    await api.criarConta('Corrente QA', 100);
    await lancamentosPage.abrir();
    await lancamentosPage.abrirNovo();
    await lancamentosPage.preencher({ valorCentavos: '10000', descricao: 'Compra simples QA' });
    await expect(lancamentosPage.checkParcelado).toBeVisible();
    await expect(lancamentosPage.inputParcelas).toHaveCount(0);
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(201);
    expect(resposta.request().postDataJSON()).not.toHaveProperty('parcelas');
    await expect(lancamentosPage.linha('Compra simples QA')).toHaveCount(1);
    const { inicio, fim } = intervalo();
    const itens = (await api.listarLancamentos(inicio, fim)).filter((l) =>
      l.descricao.includes('Compra simples QA'),
    );
    expect(itens).toHaveLength(1);
    expect(itens[0].parcelamento ?? null).toBeNull();
    expect(itens[0].descricao).toBe('Compra simples QA');
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C01',
      'Parcelado desligado cria lançamento simples',
    );
  });

  test('MG-76 / TS-001 C02 3 parcelas de R$ 100,00 mostram a prévia e as parcelas mês a mês', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    await api.criarConta('Corrente QA', 100);
    await lancamentosPage.abrir();
    await lancamentosPage.abrirNovo();
    await lancamentosPage.preencher({ valorCentavos: '10000', descricao: 'Notebook QA' });
    await lancamentosPage.marcarPago(true);
    await lancamentosPage.marcarParcelado(true);
    await lancamentosPage.informarParcelas('3');
    await expect(lancamentosPage.previa).toContainText('3x de R$ 33,33 (a última de R$ 33,34)');
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C02a',
      'Prévia 3x de R$ 33,33 (a última de R$ 33,34)',
    );
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(201);
    expect(resposta.request().postDataJSON()).toMatchObject({ parcelas: 3, pago: true });

    for (const n of [1, 2, 3]) {
      await expect(lancamentosPage.linha(`Notebook QA (${n}/3)`)).toHaveCount(1);
      if (n < 3) await lancamentosPage.proximoMes();
    }
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C02b',
      'Parcela (3/3) no terceiro mês da lista',
    );

    const { inicio, fim } = intervalo();
    const parcelas = (await api.listarLancamentos(inicio, fim)).filter((l) =>
      l.descricao.startsWith('Notebook QA'),
    );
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
    await api.criarConta('Corrente QA', 100);
    const posts: string[] = [];
    page.on('request', (r) => {
      if (r.method() === 'POST' && /\/lancamentos$/.test(r.url())) posts.push(r.url());
    });
    await lancamentosPage.abrir();
    await lancamentosPage.abrirNovo();
    await lancamentosPage.preencher({ valorCentavos: '10000', descricao: 'Parcelas inválidas QA' });
    await lancamentosPage.marcarParcelado(true);
    for (const valor of ['1', '49', '', '2.5']) {
      await test.step(`parcelas "${valor}"`, async () => {
        await lancamentosPage.informarParcelas(valor);
        await lancamentosPage.salvar();
        await expect(lancamentosPage.erroParcelas).toHaveText('Informe de 2 a 48 parcelas.');
      });
    }
    expect(posts).toHaveLength(0);
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C03',
      'Parcelas inválidas: Informe de 2 a 48 parcelas.',
    );
  });

  test('MG-76 / TS-001 C04 descrição que passa de 120 caracteres com o sufixo mostra o 400 na descrição', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    await api.criarConta('Corrente QA', 100);
    await lancamentosPage.abrir();
    await lancamentosPage.abrirNovo();
    await lancamentosPage.preencher({ valorCentavos: '10000', descricao: 'D'.repeat(118) });
    await lancamentosPage.marcarParcelado(true);
    await lancamentosPage.informarParcelas('3');
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(400);
    await expect(lancamentosPage.erroDescricao).toBeVisible();
    await expect(lancamentosPage.erroDescricao).not.toBeEmpty();
    await expect(lancamentosPage.dialogo).toBeVisible();
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C04',
      'Descrição + sufixo > 120: 400 no campo descrição',
    );
  });

  test('MG-76 / TS-001 C05 valor menor que N centavos mostra o 400 no valor', async ({
    api,
    page,
    lancamentosPage,
  }, testInfo) => {
    await api.criarConta('Corrente QA', 100);
    await lancamentosPage.abrir();
    await lancamentosPage.abrirNovo();
    await lancamentosPage.preencher({ valorCentavos: '2', descricao: 'Valor mínimo QA' });
    await lancamentosPage.marcarParcelado(true);
    await lancamentosPage.informarParcelas('3');
    const resposta = await lancamentosPage.salvarEEsperarPost();
    expect(resposta.status()).toBe(400);
    await expect(lancamentosPage.erroValor).toBeVisible();
    await expect(lancamentosPage.erroValor).not.toBeEmpty();
    await expect(lancamentosPage.dialogo).toBeVisible();
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-001',
      'C05',
      'Valor < N centavos: 400 no campo valor',
    );
  });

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
    await registrarEvidencia(page, testInfo, CARD, 'TS-001', 'C06', 'Edição sem a opção Parcelado');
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
      await registrarEvidencia(
        page,
        testInfo,
        CARD,
        'TS-002',
        c.caso,
        `Diálogo de exclusão com escopo ${c.escopo}`,
      );
      const resposta = await lancamentosPage.confirmarExclusao();
      expect(resposta.status()).toBe(204);
      expect(resposta.url()).toContain(`escopo=${c.escopo.toUpperCase()}`);
      await expect(lancamentosPage.aviso).toBeVisible();
      const { inicio, fim } = intervalo();
      const restantes = (await api.listarLancamentos(inicio, fim))
        .filter((l) => l.descricao.startsWith('Geladeira QA'))
        .map((l) => l.descricao);
      expect(restantes).toEqual(c.restantes);
      await registrarEvidencia(
        page,
        testInfo,
        CARD,
        'TS-002',
        `${c.caso}-resultado`,
        `Resultado após excluir (${c.escopo})`,
      );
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
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-002',
      'C08',
      'Transferência e lançamento comum sem escopo',
    );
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
    const { inicio, fim } = intervalo();
    const restantes = (await api.listarLancamentos(inicio, fim)).filter((l) =>
      l.descricao.startsWith('Sofá QA'),
    );
    expect(restantes).toHaveLength(3);
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-002',
      'C09',
      'Cancelar não exclui nem chama a API',
    );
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
    await page.keyboard.press('ArrowDown');
    await expect(lancamentosPage.radioEscopo('futuras')).toBeFocused();
    await expect(lancamentosPage.radioEscopo('futuras')).toBeChecked();
    await page.keyboard.press('ArrowDown');
    await expect(lancamentosPage.radioEscopo('todas')).toBeFocused();
    await expect(lancamentosPage.radioEscopo('todas')).toBeChecked();
    await registrarEvidencia(
      page,
      testInfo,
      CARD,
      'TS-002',
      'C10',
      'Layout e foco por teclado nos radios',
    );
  });
});
