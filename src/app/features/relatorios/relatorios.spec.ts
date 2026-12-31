import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Capacitor } from '@capacitor/core';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PaginaRelatorios,
  montarBarras,
  montarFatias,
  percentualTexto,
  rotuloMes,
} from './pagina-relatorios';
import { nomeArquivoCsv } from './relatorios-service';
import { CORES_ROSCA } from '../dashboard/pagina-dashboard';
import { EXPORTADOR_CSV } from './baixar-arquivo';
import { ExportacaoRestaurada } from './exportacao-restaurada';

const raiz =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';

const dois = (n: number) => String(n).padStart(2, '0');
const agora = new Date();
const ano = agora.getFullYear();
const mm = dois(agora.getMonth() + 1);
const inicioPadrao = `${ano}-${mm}-01`;
const fimPadrao = `${ano}-${mm}-${dois(new Date(ano, agora.getMonth() + 1, 0).getDate())}`;

const categorias = {
  inicio: inicioPadrao,
  fim: fimPadrao,
  tipo: 'DESPESA',
  total: 300,
  itens: [
    { categoria: { id: 'k1', nome: 'Mercado' }, valor: 200, percentual: 66.67 },
    { categoria: { id: 'k2', nome: 'Lazer' }, valor: 100, percentual: 33.33 },
  ],
};
const evolucao = {
  meses: [
    { mes: '2026-11', receitas: 0, despesas: 0, resultado: 0 },
    { mes: '2026-12', receitas: 8500, despesas: 5231.9, resultado: 3268.1 },
  ],
};

/** Captura os downloads: o nome do arquivo de cada clique no link temporário. */
function espiarDownload() {
  const nomes: string[] = [];
  const criar = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:teste');
  const revogar = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
  const clique = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    nomes.push(this.download);
  });
  return {
    nomes,
    restaurar: () => [criar, revogar, clique].forEach((spy) => spy.mockRestore()),
  };
}

describe('Relatórios (T12)', () => {
  let http: HttpTestingController;
  const exportarNativo = vi.fn();

  function montar(celular = false) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: EXPORTADOR_CSV, useValue: { exportar: exportarNativo } },
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: celular }) } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PaginaRelatorios);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const q = (id: string) => el.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    const qa = (id: string) => el.querySelectorAll<HTMLElement>(`[data-testid="${id}"]`);
    return { fixture, el, q, qa };
  }

  const reqCategorias = () => http.expectOne((r) => r.url === `${raiz}/relatorios/categorias`);
  const reqEvolucao = () => http.expectOne((r) => r.url === `${raiz}/relatorios/evolucao`);

  afterEach(() => {
    http.verify();
    vi.restoreAllMocks();
    exportarNativo.mockReset();
  });

  it.each([
    ['salvo', 'retorno-exportacao', 'Arquivo CSV salvo.'],
    ['cancelado', 'retorno-exportacao', 'Exportação cancelada.'],
    [undefined, 'erro-exportacao', 'Não foi possível exportar o arquivo. Tente novamente.'],
  ])(
    'mostra o desfecho da exportação restaurada (%s) no período exportado (MG-218)',
    (resultado, id, mensagem) => {
      const periodo = { inicio: '2026-01-01', fim: '2026-03-31' };
      localStorage.setItem('minhagrana.periodoExportacao', JSON.stringify(periodo));
      const { fixture, q } = montar();
      const restaurada = TestBed.inject(ExportacaoRestaurada);
      restaurada.receber({
        pluginId: 'ExportadorCsv',
        methodName: 'exportar',
        success: !!resultado,
        data: resultado ? { resultado } : undefined,
      });
      fixture.detectChanges();

      expect(q(id)!.textContent).toContain(mensagem);
      expect(restaurada.pendente()).toBeNull();
      expect((q('input-data-inicio') as HTMLInputElement).value).toBe(periodo.inicio);
      expect((q('input-data-fim') as HTMLInputElement).value).toBe(periodo.fim);
      const [anterior, atual] = http.match((r) => r.url === `${raiz}/relatorios/categorias`);
      expect(anterior.cancelled).toBe(true);
      expect(atual.request.params.get('inicio')).toBe(periodo.inicio);
      atual.flush(categorias);
      reqEvolucao().flush(evolucao);
      localStorage.clear();
    },
  );

  it('mostra carregando e depois o relatório com valor e percentual', () => {
    const { fixture, q, qa } = montar();
    expect(q('categorias-carregando')).not.toBeNull();
    expect(q('evolucao-carregando')).not.toBeNull();
    const c = reqCategorias();
    expect(c.request.params.get('inicio')).toBe(inicioPadrao);
    expect(c.request.params.get('fim')).toBe(fimPadrao);
    expect(c.request.params.get('tipo')).toBe('DESPESA');
    c.flush(categorias);
    const e = reqEvolucao();
    expect(e.request.params.get('meses')).toBe('6');
    e.flush(evolucao);
    fixture.detectChanges();

    expect(q('grafico-rosca')).not.toBeNull();
    expect(qa('categoria-nome')[0].textContent).toContain('Mercado');
    expect(qa('categoria-percentual')[0].textContent).toContain('66,7%');
    expect(qa('categoria-valor')[1].textContent).toContain('100,00');
    expect(q('categorias-total')).toBeNull();
    expect(q('grafico-evolucao')).not.toBeNull();
    expect(qa('barra-receitas').length).toBe(2);
    expect(q('linha-mes-2026-12')!.textContent).toContain('3.268,10');
  });

  it('deixa o gráfico ocupar a largura do card, sem limite de ampliação, e a tabela de evolução rola dentro do card, nunca a página (MG-205 rodada 2)', () => {
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();

    const grafico = q('grafico-evolucao') as HTMLElement;
    expect(grafico.style.maxInlineSize).toBe('');
    // Rótulos em HTML (tamanho fixo), não em SVG que cresce com a largura (MG-202 D-D).
    expect(grafico.querySelector('svg')).toBeNull();
    expect(grafico.querySelectorAll('.rotulo-mes').length).toBe(2);
    const tabela = q('tabela-evolucao')!;
    expect(tabela.classList).toContain('tabela-evolucao');
    // Na faixa estreita com menu lateral (601 a ~700 px) a rolagem fica no contêiner, não na página.
    expect(tabela.parentElement!.classList).toContain('rolagem');
    expect(q('linha-mes-2026-12')!.querySelector('th')!.textContent!.trim()).toBe('12/2026');
  });

  it('mostra estado vazio sem lançamentos', () => {
    const { fixture, q } = montar();
    reqCategorias().flush({ ...categorias, total: 0, itens: [] });
    reqEvolucao().flush({
      meses: [{ mes: '2026-12', receitas: 0, despesas: 0, resultado: 0 }],
    });
    fixture.detectChanges();
    expect(q('categorias-vazio')).not.toBeNull();
    expect(q('evolucao-vazio')).not.toBeNull();
    expect(q('grafico-rosca')).toBeNull();
  });

  it('mostra erro e tenta novamente em cada bloco', () => {
    const { fixture, q } = montar();
    reqCategorias().flush({}, { status: 500, statusText: 'Erro' });
    reqEvolucao().flush({}, { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(q('erro-categorias')).not.toBeNull();
    expect(q('erro-evolucao')).not.toBeNull();

    q('btn-tentar-novamente-categorias')!.click();
    q('btn-tentar-novamente-evolucao')!.click();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    expect(q('erro-categorias')).toBeNull();
    expect(q('grafico-rosca')).not.toBeNull();
    expect(q('grafico-evolucao')).not.toBeNull();
  });

  it('troca o tipo e a quantidade de meses', () => {
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();

    q('aba-receita')!.querySelector('button')!.click();
    expect(reqCategorias().request.params.get('tipo')).toBe('RECEITA');
    q('btn-meses-12')!.querySelector('button')!.click();
    expect(reqEvolucao().request.params.get('meses')).toBe('12');
  });

  it('refaz o relatório ao mudar o período e bloqueia período inválido', () => {
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);

    const inicio = q('input-data-inicio') as HTMLInputElement;
    inicio.value = `${ano}-${mm}-05`;
    inicio.dispatchEvent(new Event('change'));
    expect(reqCategorias().request.params.get('inicio')).toBe(`${ano}-${mm}-05`);

    const fim = q('input-data-fim') as HTMLInputElement;
    fim.value = `${ano}-${mm}-02`;
    fim.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    http.expectNone((r) => r.url === `${raiz}/relatorios/categorias`);
    expect(q('erro-periodo')!.textContent).toContain('anterior');
    expect((q('btn-exportar-csv') as HTMLButtonElement).disabled).toBe(true);

    inicio.value = '1999-12-31';
    inicio.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    expect(q('erro-periodo')!.textContent).toContain('devem estar entre');
  });

  it('exibe o Exportar CSV como botão secundário de contorno, sem ícone (MG-204 D3)', () => {
    const { q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    const botao = q('btn-exportar-csv')!;
    expect(botao.classList).toContain('mat-mdc-outlined-button');
    expect(botao.classList).not.toContain('mat-mdc-unelevated-button');
    expect(botao.querySelector('mat-icon')).toBeNull();
    expect(botao.textContent!.trim()).toBe('Exportar CSV');
  });

  it('usa quadrados arredondados na legenda do gráfico de barras (MG-204 D15)', () => {
    const { fixture, el } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    const marcas = el.querySelectorAll('.legenda-barras .cor');
    expect(marcas.length).toBe(2);
    marcas.forEach((m) => expect(m.classList).toContain('quadrado'));
  });

  it('usa os títulos e a tipografia do Figma (MG-203 D5, D6)', () => {
    const { fixture, el, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    expect(el.querySelector('h1')!.textContent).toBe('Relatórios');
    expect(el.querySelector('#titulo-categorias')!.textContent!.trim()).toBe(
      'Despesas por categoria',
    );
    expect(el.querySelector('#titulo-evolucao')!.textContent).toBe(
      'Evolução de receitas e despesas',
    );
    q('aba-receita')!.querySelector('button')!.click();
    reqCategorias().flush({ ...categorias, tipo: 'RECEITA' });
    fixture.detectChanges();
    expect(el.querySelector('#titulo-categorias')!.textContent!.trim()).toBe(
      'Receitas por categoria',
    );
  });

  it('termina a tabela por categoria com a linha Total e 100% (MG-203 D9)', () => {
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    const total = q('linha-total-categorias')!;
    expect(total.closest('tfoot')).not.toBeNull();
    const txt = total.textContent!.replace(/\s+/g, ' ');
    expect(txt).toContain('Total');
    expect(txt).toContain('300,00');
    expect(txt).toContain('100%');
  });

  it('MG-205 D18 celular: tabela por categoria com duas colunas, Categoria e Valor · %', () => {
    const { fixture, q } = montar(true);
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    const tabela = q('tabela-categorias')!;
    const cab = Array.from(tabela.querySelectorAll('thead th')).map((th) => th.textContent!.trim());
    expect(cab).toEqual(['Categoria', 'Valor · %']);
    for (const linha of Array.from(tabela.querySelectorAll('tbody tr, tfoot tr'))) {
      expect(linha.children.length).toBe(2);
    }
    const primeira = q('linha-categoria-k1')!.lastElementChild!;
    expect(primeira.textContent!.replace(/\s+/g, ' ').trim()).toBe('R$ 200,00 · 66,7%');
    const total = q('linha-total-categorias')!.lastElementChild!;
    expect(total.textContent!.replace(/\s+/g, ' ').trim()).toBe('R$ 300,00 · 100%');
  });

  it('MG-205 D18 desktop: tabela por categoria mantém as três colunas', () => {
    const { fixture, q } = montar(false);
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    fixture.detectChanges();
    const cab = Array.from(q('tabela-categorias')!.querySelectorAll('thead th')).map((th) =>
      th.textContent!.trim(),
    );
    expect(cab).toEqual(['Categoria', 'Valor', '%']);
    expect(q('linha-categoria-k1')!.children.length).toBe(3);
  });

  it('exporta o CSV do período e baixa o arquivo', () => {
    const { nomes, restaurar } = espiarDownload();
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);

    q('btn-exportar-csv')!.click();
    const r = http.expectOne((x) => x.url === `${raiz}/relatorios/lancamentos.csv`);
    expect(r.request.params.get('inicio')).toBe(inicioPadrao);
    expect(r.request.params.get('fim')).toBe(fimPadrao);
    expect(r.request.responseType).toBe('blob');
    fixture.detectChanges();
    expect((q('btn-exportar-csv') as HTMLButtonElement).disabled).toBe(true);
    r.flush(new Blob(['data;descricao\r\n']), {
      headers: { 'Content-Disposition': 'attachment; filename="lancamentos-2027-01.csv"' },
    });
    expect(nomes.length).toBe(1);
    expect(nomes[0]).toBe('lancamentos-2027-01.csv');
    restaurar();
  });

  it('usa o nome do contrato quando o cabeçalho não vem e trata erro na exportação', () => {
    const { nomes, restaurar } = espiarDownload();
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);

    q('btn-exportar-csv')!.click();
    http.expectOne((x) => x.url === `${raiz}/relatorios/lancamentos.csv`).flush(new Blob(['x']));
    expect(nomes[0]).toBe(`lancamentos-${ano}-${mm}.csv`);

    q('btn-exportar-csv')!.click();
    http
      .expectOne((x) => x.url === `${raiz}/relatorios/lancamentos.csv`)
      .flush(new Blob(['x']), { status: 500, statusText: 'Erro' });
    fixture.detectChanges();
    expect(q('erro-exportacao')!.textContent).toContain('Não foi possível exportar');
    expect(nomes.length).toBe(1);

    q('btn-exportar-csv')!.click();
    http
      .expectOne((x) => x.url === `${raiz}/relatorios/lancamentos.csv`)
      .flush(new Blob(['x']), { status: 400, statusText: 'Erro' });
    fixture.detectChanges();
    expect(q('erro-exportacao')!.textContent).toContain('Período inválido');
    restaurar();
  });

  it.each([
    ['salvo', 'Arquivo CSV salvo.'],
    ['compartilhado', 'Arquivo CSV compartilhado.'],
    ['cancelado', 'Exportação cancelada.'],
    ['falha', 'Não foi possível exportar o arquivo.'],
  ])('preserva o CSV e mostra feedback na exportação nativa (%s)', async (resultado, mensagem) => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    let concluir!: () => void;
    exportarNativo.mockImplementation(
      () =>
        new Promise((resolve, reject) => {
          concluir = () =>
            resultado === 'falha' ? reject(new Error('falha nativa')) : resolve({ resultado });
        }),
    );
    const { fixture, q } = montar();
    reqCategorias().flush(categorias);
    reqEvolucao().flush(evolucao);
    const botao = q('btn-exportar-csv') as HTMLButtonElement;
    botao.click();
    const bytesCsv = new Blob(['\uFEFFdata;descrição\r\n']);
    http
      .expectOne((x) => x.url === `${raiz}/relatorios/lancamentos.csv`)
      .flush(bytesCsv, {
        headers: { 'Content-Disposition': 'attachment; filename="lancamentos-2027-01.csv"' },
      });

    await vi.waitFor(() =>
      expect(exportarNativo).toHaveBeenCalledExactlyOnceWith({
        nome: 'lancamentos-2027-01.csv',
        base64: '77u/ZGF0YTtkZXNjcmnDp8Ojbw0K',
      }),
    );
    fixture.detectChanges();
    expect(botao.disabled).toBe(true);
    concluir();
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(
        q(resultado === 'falha' ? 'erro-exportacao' : 'retorno-exportacao')?.textContent,
      ).toContain(mensagem);
      expect(botao.disabled).toBe(false);
    });
  });
});

describe('funções do relatório', () => {
  it('monta as fatias acumulando o percentual', () => {
    const f = montarFatias(categorias.itens);
    expect(f[0].inicio).toBe(0);
    expect(f[1].inicio).toBeCloseTo(66.67);
  });

  it('escala as barras pelo maior valor e zera meses sem movimento', () => {
    const b = montarBarras(evolucao.meses);
    expect(b[0].receitas).toBe(0);
    expect(b[1].receitas).toBe(100);
    expect(b[1].receitas).toBeGreaterThan(b[1].despesas);
    expect(montarBarras([])).toEqual([]);
  });

  it('formata o percentual com uma casa em pt-BR (MG-203 D7)', () => {
    expect(percentualTexto(35.36)).toBe('35,4%');
    expect(percentualTexto(50)).toBe('50,0%');
    expect(percentualTexto(5.54)).toBe('5,5%');
  });

  it('formata rótulo do mês e nome do arquivo', () => {
    expect(rotuloMes('2026-08')).toBe('Ago');
    expect(rotuloMes('2026-12')).toBe('Dez');
    expect(rotuloMes('2027-01')).toBe('Jan');
    expect(nomeArquivoCsv('2027-01-01', '2027-01-31')).toBe('lancamentos-2027-01.csv');
    expect(nomeArquivoCsv('2027-01-15', '2027-02-10')).toBe(
      'lancamentos-2027-01-15_2027-02-10.csv',
    );
  });
});

/** Luminância relativa (WCAG 2.2) de uma cor #rrggbb. */
function luminancia(hex: string): number {
  const [r, g, b] = [1, 3, 5]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

describe('MG-206 contraste da paleta da rosca (WCAG 1.4.11, RNF06)', () => {
  it.each(CORES_ROSCA.map((cor) => [cor]))(
    'a fatia %s tem ao menos 3:1 sobre o fundo branco',
    (cor) => {
      const razao = 1.05 / (luminancia(cor) + 0.05);
      expect(razao).toBeGreaterThanOrEqual(3);
    },
  );

  it('mantém as cores todas distintas', () => {
    expect(new Set(CORES_ROSCA).size).toBe(CORES_ROSCA.length);
  });
});
