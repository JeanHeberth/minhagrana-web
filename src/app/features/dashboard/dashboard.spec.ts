import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PaginaDashboard, montarFatias } from './pagina-dashboard';

const raiz =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';

const dois = (n: number) => String(n).padStart(2, '0');
const agora = new Date();
const mesAtual = `${agora.getFullYear()}-${dois(agora.getMonth() + 1)}`;
const proximo = new Date(agora.getFullYear(), agora.getMonth() + 1, 1);
const mesProximo = `${proximo.getFullYear()}-${dois(proximo.getMonth() + 1)}`;

const conta = { id: 'a1', nome: 'Nubank', tipo: 'CORRENTE', saldoInicial: 0, saldoAtual: 0 };

const completo = {
  mes: mesAtual,
  saldoTotal: 5819.5,
  receitas: 5000,
  despesas: 640.5,
  resultado: 4359.5,
  despesasPorCategoria: [
    { categoria: { id: 'k1', nome: 'Mercado' }, valor: 500, percentual: 78.06 },
    { categoria: { id: 'k2', nome: 'Pets' }, valor: 140.5, percentual: 21.94 },
  ],
  ultimosLancamentos: [
    {
      id: 'l1',
      tipo: 'DESPESA',
      descricao: 'Mercado do mês',
      valor: 500,
      data: `${mesAtual}-10`,
      pago: true,
      conta: { id: 'a1', nome: 'Nubank' },
      categoria: { id: 'k1', nome: 'Mercado' },
    },
    {
      id: 'l2',
      tipo: 'RECEITA',
      descricao: 'Salário',
      valor: 5000,
      data: `${mesAtual}-05`,
      pago: false,
      conta: { id: 'a1', nome: 'Nubank' },
    },
  ],
  alertas: [
    {
      id: 'o1',
      categoria: { id: 'k1', nome: 'Mercado' },
      mes: mesAtual,
      valorLimite: 555,
      gasto: 500,
      percentual: 90.09,
      status: 'ATENCAO',
    },
  ],
};

const vazio = {
  mes: mesProximo,
  saldoTotal: 5819.5,
  receitas: 0,
  despesas: 0,
  resultado: 0,
  despesasPorCategoria: [],
  ultimosLancamentos: [],
  alertas: [],
};

describe('MG-87 / T05 Dashboard', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaDashboard>>;
  let el: HTMLElement;

  const q = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  const texto = (id: string) => q(id)?.textContent?.replace(/\s+/g, ' ').trim();
  const dash = (mes: string) =>
    http.expectOne((r) => r.url === `${raiz}/dashboard` && r.params.get('mes') === mes);
  const contas = (lista: unknown[] = [conta]) =>
    http.expectOne((r) => r.url === `${raiz}/contas`).flush(lista);

  async function montar(): Promise<void> {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaDashboard);
    el = fixture.nativeElement;
    fixture.detectChanges();
  }

  async function responder(req: TestRequest, corpo: object): Promise<void> {
    req.flush(corpo);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  afterEach(() => http.verify());

  it('mostra carregando e depois os quatro cards com os valores da API', async () => {
    await montar();
    expect(q('dashboard-carregando')).not.toBeNull();
    contas();
    await responder(dash(mesAtual), completo);
    expect(q('dashboard-carregando')).toBeNull();
    expect(texto('valor-saldo-total')).toContain('5.819,50');
    expect(texto('valor-receitas')).toContain('5.000,00');
    expect(texto('valor-despesas')).toContain('640,50');
    expect(texto('valor-resultado')).toContain('4.359,50');
  });

  it('MG-208 usa os rótulos do Figma e o Resultado sem prefixo + nem verde', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const rotulo = (id: string) => q(id)?.querySelector('.rotulo')?.textContent?.trim();
    expect(rotulo('card-saldo-total')).toBe('Saldo total');
    expect(rotulo('card-receitas')).toBe('Receitas do mês');
    expect(rotulo('card-despesas')).toBe('Despesas do mês');
    expect(rotulo('card-resultado')).toBe('Resultado do mês');
    expect(el.querySelector('#titulo-alertas')?.textContent?.trim()).toBe('Alertas de orçamento');
    const resultado = q('valor-resultado')!;
    expect(resultado.textContent).not.toContain('+');
    expect(resultado.classList.contains('receita')).toBe(false);
    expect(resultado.classList.contains('despesa')).toBe(false);
  });

  it('MG-208 mostra o Resultado negativo com sinal de menos e a cor de despesa', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...completo, resultado: -150 });
    expect(texto('valor-resultado')).toContain('-');
    expect(q('valor-resultado')?.classList.contains('despesa')).toBe(true);
  });

  it('MG-208 informa ao CSS o tamanho do maior valor dos cards para a fonte não quebrar o número', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const resumo = q('dashboard-resumo')!;
    // "R$ 5.819,50" é o maior dos quatro valores (11 caracteres).
    expect(resumo.style.getPropertyValue('--caracteres')).toBe('11');
    expect(q('valor-receitas')?.textContent?.trim().length).toBeLessThanOrEqual(11);
  });

  it('MG-208 conta o sinal de menos e os seis dígitos no pior caso dos cards', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...completo, saldoTotal: 123456.78, resultado: -123456.78 });
    expect(texto('valor-resultado')).toBe('-R$ 123.456,78');
    expect(q('dashboard-resumo')?.style.getPropertyValue('--caracteres')).toBe('14');
  });

  it('MG-208 aplica tipografia, cores do guia e padding de 20 px (estilos do componente)', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const css = (e: Element | null | undefined) => getComputedStyle(e!);
    const valorCard = css(q('valor-receitas'));
    expect(valorCard.fontWeight).toBe('700');
    // O tamanho (máx. 22 px) usa unidades de container (cqi), que o jsdom não calcula: medido no navegador.
    expect(valorCard.fontVariantNumeric).toBe('tabular-nums');
    expect(css(el.querySelector('h1')).fontWeight).toBe('700');
    expect(css(el.querySelector('#titulo-alertas')).fontWeight).toBe('600');
    expect(css(q('dashboard-alertas')).padding).toBe('20px');
    expect(css(q('ultimo-l1')?.querySelector('[data-testid="ultimo-valor"]')).fontWeight).toBe(
      '600',
    );
  });

  it('desenha a rosca com uma fatia por categoria e a legenda com valor e percentual', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(q('grafico-rosca')).not.toBeNull();
    expect(q('fatia-k1')).not.toBeNull();
    expect(q('fatia-k2')?.getAttribute('stroke-dashoffset')).toBe('-53.06');
    expect(texto('legenda-k1')).toContain('Mercado');
    expect(texto('legenda-k1')).toContain('500,00');
    expect(texto('legenda-k1')).toContain('78%');
    expect(texto('legenda-k1')).not.toContain('78,06');
  });

  it('MG-210 a legenda mantém marcador de 12 px, percentual Bold tabular e não herda o padding dos últimos', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const css = (e: Element | null | undefined) => getComputedStyle(e!);
    const linha = q('legenda-k1')!;
    const cor = css(linha.querySelector('.cor'));
    // O jsdom não calcula a altura renderizada: confere as medidas definidas (12 px, círculo).
    expect([cor.inlineSize, cor.blockSize, cor.borderRadius]).toEqual(['12px', '12px', '50%']);
    const p = css(linha.querySelector('[data-testid="legenda-percentual"]'));
    expect(p.fontWeight).toBe('700');
    expect(p.textAlign).toBe('end');
    // Coluna do percentual de 56 px (3,5 rem) e padding 0 (CA11 do MG-211); a altura de 20 px por
    // item vem do body-medium do tema, medida no navegador.
    expect(p.minWidth).toBe('56px');
    expect([css(linha).paddingTop, css(linha).paddingLeft]).toEqual(['0px', '0px']);
    expect(css(linha).fontVariantNumeric).toBe('tabular-nums');
    expect(css(linha).gridTemplateColumns).toBe('auto minmax(0px, 1fr) auto auto');
    expect(css(linha).paddingTop).not.toBe('9px');
    expect(css(q('ultimo-l1')).paddingTop).toBe('9px');
  });

  it('MG-211 a legenda não quebra palavra no meio, mantém valor e percentual em uma linha e expõe o nome completo', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    // O jsdom não resolve media queries nem mede texto: confere as regras que definem a quebra
    // (as larguras a 360 e 390 px úteis são medidas no navegador).
    const css = (e: Element | null | undefined) => getComputedStyle(e!);
    const linha = q('legenda-k1')!;
    const nome = linha.querySelector('[data-testid="legenda-nome"]')!;
    expect(css(nome).overflowWrap).not.toBe('anywhere');
    expect(css(nome).overflow).toBe('hidden');
    expect(css(nome).textOverflow).toBe('ellipsis');
    expect(nome.getAttribute('title')).toBe('Mercado');
    expect(css(linha).paddingRight).toBe('0px');
    // Valor e percentual não quebram (a linha é nowrap); só o nome volta a quebrar entre palavras.
    expect(css(linha).whiteSpace).toBe('nowrap');
    expect(css(nome).whiteSpace).toBe('normal');
  });

  it('MG-211 rosca e legenda quebram de linha pela largura do card, não da tela (tablet)', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    // O jsdom não faz layout: confere as regras que empilham (a medida a 360-1920 px é no navegador).
    const grafico = getComputedStyle(q('dashboard-grafico')!.querySelector('.grafico')!);
    expect([grafico.display, grafico.flexWrap]).toEqual(['flex', 'wrap']);
    expect(getComputedStyle(q('grafico-legenda')!).flex).toBe('1 1 304px');
    expect(getComputedStyle(q('grafico-rosca')!).flex).toBe('0 0 min(100%, 176px)');
  });

  it('lista os últimos lançamentos, marca pendente e sinaliza despesa', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(texto('ultimo-l1')).toContain('Mercado do mês');
    expect(texto('ultimo-l1')).toContain('10/' + mesAtual.slice(5));
    expect(q('ultimo-l1')?.querySelector('[data-testid="ultimo-valor"]')?.textContent).toContain(
      '-',
    );
    expect(q('ultimo-l1')?.querySelector('[data-testid="ultimo-pendente"]')).toBeNull();
    expect(q('ultimo-l2')?.querySelector('[data-testid="ultimo-pendente"]')).not.toBeNull();
  });

  it('mostra os orçamentos em alerta com status e percentual', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(texto('alerta-k1')).toContain('Mercado');
    expect(texto('alerta-k1')).toContain('ATENÇÃO');
    expect(texto('alerta-k1')).toContain('90,09%');
  });

  it('MG-83 destaca Atenção em #D98A00 e Estourado em #C62828, com o percentual real', async () => {
    await montar();
    contas();
    const estourado = {
      id: 'o2',
      categoria: { id: 'k2', nome: 'Lazer' },
      mes: mesAtual,
      valorLimite: 200,
      gasto: 250,
      percentual: 125,
      status: 'ESTOURADO',
    };
    await responder(dash(mesAtual), { ...completo, alertas: [...completo.alertas, estourado] });
    const cor = (id: string, parte: string) =>
      getComputedStyle(q(id)!.querySelector(parte)!).getPropertyValue('--cor-status');
    expect(cor('alerta-k1', '.barra')).toBe('#d98a00');
    expect(cor('alerta-k2', '.barra')).toBe('#c62828');
    expect(q('alerta-k1')?.classList.contains('atencao')).toBe(true);
    expect(q('alerta-k2')?.classList.contains('estourado')).toBe(true);
    expect(q('alerta-k2')?.querySelector('[data-testid="alerta-status"]')?.textContent).toContain(
      'ESTOURADO',
    );
    expect(texto('alerta-k2')).toContain('125%');
    expect(q('alerta-k2')?.querySelector('.barra')?.getAttribute('aria-valuenow')).toBe('100');
  });

  it('MG-209 mantém a ordem resumo, categorias, alertas e últimos no DOM', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const ordem = [
      'dashboard-resumo',
      'dashboard-grafico',
      'dashboard-alertas',
      'dashboard-ultimos',
    ].map((id) => q(id)!);
    ordem.forEach((bloco) => expect(bloco).not.toBeNull());
    for (let i = 1; i < ordem.length; i++) {
      expect(
        ordem[i - 1].compareDocumentPosition(ordem[i]) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it('MG-209 sem alertas as categorias ocupam a largura total da linha', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...completo, alertas: [] });
    expect(q('dashboard-grafico')?.classList.contains('largura-total')).toBe(true);
  });

  it('MG-209 com alertas as categorias dividem a linha com eles', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(q('dashboard-grafico')?.classList.contains('largura-total')).toBe(false);
  });

  it('esconde o bloco de alertas quando não há orçamento em alerta', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...completo, alertas: [] });
    expect(q('dashboard-alertas')).toBeNull();
  });

  it('troca de mês consultando a API com o novo mês', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    q('btn-mes-proximo')?.click();
    fixture.detectChanges();
    expect(q('dashboard-carregando')).not.toBeNull();
    await responder(dash(mesProximo), vazio);
    expect(texto('mes-atual')).toContain(String(proximo.getFullYear()));
    expect(texto('valor-saldo-total')).toContain('5.819,50');
  });

  it('mês sem movimento mostra zeros e a mensagem de estado vazio', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...vazio, mes: mesAtual });
    expect(texto('valor-receitas')).toContain('0,00');
    expect(q('dashboard-vazio')).not.toBeNull();
    expect(q('grafico-rosca')).toBeNull();
  });

  it('sem contas oferece cadastrar a primeira conta', async () => {
    await montar();
    contas([]);
    await responder(dash(mesAtual), { ...vazio, mes: mesAtual, saldoTotal: 0 });
    expect(texto('btn-cadastrar-conta')).toContain('Cadastre sua primeira conta');
  });

  it('com contas não mostra o convite de cadastro', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(q('dashboard-sem-contas')).toBeNull();
  });

  it('falha na lista de contas não derruba o dashboard nem mostra o convite', async () => {
    await montar();
    http
      .expectOne((r) => r.url === `${raiz}/contas`)
      .flush({}, { status: 500, statusText: 'Erro' });
    await responder(dash(mesAtual), completo);
    expect(q('dashboard-sem-contas')).toBeNull();
    expect(texto('valor-receitas')).toContain('5.000,00');
  });

  it('o botão Lançamento abre a tela de lançamentos com novo=1', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    const link = q('btn-novo-lancamento-dashboard') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/lancamentos?novo=1');
  });

  it('erro mostra a mensagem e Tentar novamente refaz a consulta', async () => {
    await montar();
    contas();
    dash(mesAtual).flush({}, { status: 500, statusText: 'Erro' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('erro-dashboard')).not.toBeNull();
    expect(q('erro-dashboard')?.getAttribute('role')).toBe('alert');
    q('btn-tentar-novamente')?.click();
    fixture.detectChanges();
    await responder(dash(mesAtual), completo);
    expect(q('erro-dashboard')).toBeNull();
    expect(texto('valor-receitas')).toContain('5.000,00');
  });

  it('resultado negativo recebe a cor de despesa', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), { ...completo, resultado: -10 });
    expect(q('valor-resultado')?.classList.contains('despesa')).toBe(true);
  });

  it('montarFatias acumula o início de cada fatia e repete cores além da paleta', () => {
    const itens = Array.from({ length: 10 }, (_, i) => ({
      categoria: { id: `c${i}`, nome: `C${i}` },
      valor: 1,
      percentual: 10,
    }));
    const fatias = montarFatias(itens);
    expect(fatias[3].inicio).toBe(30);
    expect(fatias[8].cor).toBe(fatias[0].cor);
  });

  describe('MG-210 alertas e últimos lançamentos (Figma T05)', () => {
    const alerta = (id: string, status: string, percentual: number) => ({
      id: 'o' + id,
      categoria: { id, nome: 'Cat ' + id },
      mes: mesAtual,
      valorLimite: 100,
      gasto: percentual,
      percentual,
      status,
    });

    async function comTresStatus(): Promise<void> {
      await montar();
      contas();
      await responder(dash(mesAtual), {
        ...completo,
        alertas: [alerta('a', 'OK', 40), alerta('b', 'ATENCAO', 90), alerta('c', 'ESTOURADO', 125)],
      });
    }
    const parte = (id: string, sel: string) => q('alerta-' + id)!.querySelector<HTMLElement>(sel)!;
    const css = (e: Element) => getComputedStyle(e);

    it('CA4 usa os rótulos da tela de Orçamentos e não mostra "Dentro do limite"', async () => {
      await comTresStatus();
      const selo = (id: string) => parte(id, '[data-testid="alerta-status"]').textContent?.trim();
      expect([selo('a'), selo('b'), selo('c')]).toEqual(['OK', 'ATENÇÃO', 'ESTOURADO']);
      expect(el.textContent).not.toContain('Dentro do limite');
    });

    it('CA2 cada status usa a sua cor na barra e nenhum usa a de outro', async () => {
      await comTresStatus();
      const cor = (id: string) => css(parte(id, '.barra')).getPropertyValue('--cor-status');
      expect([cor('a'), cor('b'), cor('c')]).toEqual(['#2e7d32', '#d98a00', '#c62828']);
    });

    it('CA3 o percentual usa a cor do status e o tom escuro 7A5200 em Atenção', async () => {
      await comTresStatus();
      const cor = (id: string) =>
        css(parte(id, '[data-testid="alerta-percentual"]')).getPropertyValue('--cor-texto');
      expect([cor('a'), cor('b'), cor('c')]).toEqual(['#2e7d32', '#7a5200', '#c62828']);
      const p = css(parte('b', '[data-testid="alerta-percentual"]'));
      expect(p.fontWeight).toBe('700');
      expect(p.fontSize).toBe('14px');
    });

    it('CA1 a barra tem 8 px de altura e raio 4 px, com o preenchimento limitado a 100%', async () => {
      await comTresStatus();
      const barra = css(parte('c', '.barra'));
      expect(barra.blockSize).toBe('8px');
      expect(barra.borderRadius).toBe('4px');
      expect(parte('c', '.preenchimento').style.inlineSize).toBe('100%');
    });

    it('CA5/CA7 mostra ícone decorativo, subtítulo com categoria e conta, e sinal + na receita', async () => {
      await montar();
      contas();
      await responder(dash(mesAtual), completo);
      const l1 = q('ultimo-l1')!;
      expect(l1.querySelector('[data-testid="ultimo-icone"]')?.getAttribute('aria-hidden')).toBe(
        'true',
      );
      expect(texto('ultimo-l1')).toContain('Mercado · Nubank');
      // Sem categoria no lançamento, o subtítulo traz só a conta.
      expect(q('ultimo-l2')?.querySelector('[data-testid="ultimo-subtitulo"]')?.textContent).toBe(
        'Nubank',
      );
      expect(q('ultimo-l2')?.querySelector('[data-testid="ultimo-valor"]')?.textContent).toContain(
        '+',
      );
    });
  });
});
