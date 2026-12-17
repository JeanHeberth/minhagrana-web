import { BreakpointObserver } from '@angular/cdk/layout';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaginaLancamentos } from './pagina-lancamentos';

const raiz =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';
const base = `${raiz}/lancamentos`;

const hoje = new Date();
const dois = (n: number) => String(n).padStart(2, '0');
const mesAtual = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}`;
const ultimoDiaAtual = dois(new Date(hoje.getFullYear(), hoje.getMonth() + 1, 0).getDate());
const proximo = new Date(hoje.getFullYear(), hoje.getMonth() + 1, 1);
const mesProximo = `${proximo.getFullYear()}-${dois(proximo.getMonth() + 1)}`;

const mercado = {
  id: 'l1',
  tipo: 'DESPESA',
  descricao: 'Mercado do mês',
  valor: 452.37,
  data: `${mesAtual}-10`,
  pago: true,
  conta: { id: 'c1', nome: 'Nubank' },
  categoria: { id: 'k1', nome: 'Mercado' },
};
const uber = { ...mercado, id: 'l2', descricao: 'Uber', valor: 32.9, pago: false };
const salario = {
  ...mercado,
  id: 'l3',
  tipo: 'RECEITA',
  descricao: 'Salário',
  valor: 8500,
  data: `${mesAtual}-05`,
};
const totais = { receitas: 8500, despesas: 485.27, resultado: 8014.73 };

function pagina(content: unknown[], extra: Record<string, unknown> = {}) {
  return {
    content,
    page: 0,
    size: 20,
    totalElements: content.length,
    totalPages: content.length ? 1 : 0,
    totais,
    ...extra,
  };
}

describe('MG-63 / T06 Lançamentos', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaLancamentos>>;
  let el: HTMLElement;

  function montar(celular = false) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () => of({ matches: celular, breakpoints: {} }),
            isMatched: () => celular,
          },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaLancamentos);
    el = fixture.nativeElement;
    fixture.detectChanges();
    // Contas e categorias dos filtros.
    http.expectOne({ method: 'GET', url: `${raiz}/contas?incluirArquivadas=false` }).flush([
      {
        id: 'c1',
        nome: 'Nubank',
        tipo: 'CORRENTE',
        saldoInicial: 0,
        saldoAtual: 0,
        arquivada: false,
      },
    ]);
    http
      .expectOne((r) => r.method === 'GET' && r.url === `${raiz}/categorias`)
      .flush([{ id: 'k1', nome: 'Mercado', tipo: 'DESPESA', padrao: true, ativa: true }]);
  }

  afterEach(() => {
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  const q = <T extends HTMLElement>(id: string) => el.querySelector<T>(`[data-testid="${id}"]`);

  async function atualizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  const listar = (params: Record<string, string> = {}): TestRequest =>
    http.expectOne(
      (r) =>
        r.method === 'GET' &&
        r.url === base &&
        Object.entries(params).every(([k, v]) => r.params.get(k) === v),
    );

  /** Abre o menu do chip de mês (celular) e escolhe uma opção, que vive no overlay. */
  async function escolherOpcaoMes(id: string) {
    clicar('chip-mes');
    await atualizar();
    const opcao = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
    if (!opcao) throw new Error(`Ausente: ${id}`);
    opcao.click();
    fixture.detectChanges();
  }

  async function carregar(content: unknown[] = [mercado, uber, salario], extra = {}) {
    listar().flush(pagina(content, extra));
    await atualizar();
  }

  function clicar(id: string) {
    const botao = q<HTMLElement>(id);
    if (!botao) throw new Error(`Ausente: ${id}`);
    botao.click();
    fixture.detectChanges();
  }

  function escolher(id: string, valor: string) {
    const campo = q<HTMLSelectElement>(id);
    if (!campo) throw new Error(`Ausente: ${id}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it('MG-63 / TS-001 mostra o mês atual agrupado por dia com totais', async () => {
    montar();
    expect(q('lancamentos-carregando')).not.toBeNull();
    const req = listar({
      inicio: `${mesAtual}-01`,
      fim: `${mesAtual}-${ultimoDiaAtual}`,
      page: '0',
      size: '20',
    });
    req.flush(pagina([mercado, uber, salario]));
    await atualizar();

    expect(q(`grupo-dia-${mesAtual}-10`)?.querySelectorAll('li').length).toBe(2);
    expect(q(`grupo-dia-${mesAtual}-05`)?.querySelectorAll('li').length).toBe(1);
    expect(q(`grupo-dia-${mesAtual}-10`)?.querySelector('h2')?.textContent).toMatch(
      /^Sexta|^Segunda|^Terça|^Quarta|^Quinta|^Sábado|^Domingo/,
    );
    expect(q('valor-lancamento-l1')?.textContent).toMatch(/−\s*R\$\s*452,37/);
    expect(q('valor-lancamento-l3')?.textContent).toMatch(/\+\s*R\$\s*8\.500,00/);
    expect(q('lancamento-l2')?.textContent).toContain('Pendente');
    expect(q('total-receitas')?.textContent).toMatch(/R\$\s*8\.500,00/);
    expect(q('total-despesas')?.textContent).toMatch(/R\$\s*485,27/);
    expect(q('total-resultado')?.textContent).toMatch(/R\$\s*8\.014,73/);
    expect(q('mes-atual')?.textContent).toMatch(/\d{4}$/);
  });

  it('MG-63 / TS-002 trocar de mês muda a lista e mantém os filtros', async () => {
    montar();
    await carregar();
    escolher('select-filtro-tipo', 'DESPESA');
    listar({ tipo: 'DESPESA' }).flush(pagina([mercado]));
    await atualizar();

    clicar('btn-mes-proximo');
    const req = listar({ inicio: `${mesProximo}-01`, tipo: 'DESPESA', page: '0' });
    req.flush(pagina([uber]));
    await atualizar();
    expect(q('lancamento-l2')).not.toBeNull();
    expect(q('lancamento-l1')).toBeNull();
    expect(q<HTMLSelectElement>('select-filtro-tipo')?.value).toBe('DESPESA');
  });

  it.each([
    { celular: false, vazio: false },
    { celular: true, vazio: true },
  ])(
    'MG-147 oculta o mês anterior no erro e recarrega o novo mês (celular=$celular)',
    async ({ celular, vazio }) => {
      montar(celular);
      if (vazio) {
        await carregar([], { totais: { receitas: 0, despesas: 0, resultado: 0 } });
      } else {
        await carregar([mercado]);
      }

      if (celular) {
        await escolherOpcaoMes('opcao-mes-proximo');
      } else {
        clicar('btn-mes-proximo');
      }
      const params = { inicio: `${mesProximo}-01`, page: '0' };
      listar(params).flush(null, { status: 503, statusText: 'Indisponível' });
      await atualizar();
      expect(q('lancamento-l1')).toBeNull();
      expect(q('lancamentos-vazio-mes')).toBeNull();
      expect(q('total-receitas')).toBeNull();
      expect(q('total-despesas')).toBeNull();
      expect(q('total-resultado')).toBeNull();
      expect(q('erro-lancamentos')?.textContent).toContain(
        'Não foi possível carregar os lançamentos.',
      );

      clicar('btn-tentar-novamente');
      listar(params).flush(
        pagina([{ ...salario, data: `${mesProximo}-05` }], {
          totais: { receitas: 8500, despesas: 0, resultado: 8500 },
        }),
      );
      await atualizar();
      expect(q('erro-lancamentos')).toBeNull();
      expect(q('lancamento-l3')).not.toBeNull();
      expect(q('total-resultado')?.textContent).toContain('8.500,00');
    },
  );

  it('MG-63 / TS-003 combina filtros de conta, categoria, tipo e situação', async () => {
    montar();
    await carregar();
    escolher('select-filtro-conta', 'c1');
    listar({ contaId: 'c1' }).flush(pagina([mercado]));
    await atualizar();
    escolher('select-filtro-categoria', 'k1');
    listar({ contaId: 'c1', categoriaId: 'k1' }).flush(pagina([mercado]));
    await atualizar();
    escolher('select-filtro-tipo', 'DESPESA');
    listar({ contaId: 'c1', categoriaId: 'k1', tipo: 'DESPESA' }).flush(pagina([mercado]));
    await atualizar();
    escolher('select-filtro-situacao', 'PAGO');
    const req = listar({ contaId: 'c1', categoriaId: 'k1', tipo: 'DESPESA', pago: 'true' });
    req.flush(pagina([mercado]));
    await atualizar();
    expect(q('lancamento-l1')).not.toBeNull();
    expect(q('lancamento-l2')).toBeNull();
  });

  it('MG-63 / TS-004 navega entre as páginas', async () => {
    montar();
    await carregar([mercado], { totalElements: 64, totalPages: 4 });
    expect(q('resumo-paginacao')?.textContent).toContain('Mostrando 1–1 de 64 lançamentos');
    expect(q<HTMLButtonElement>('btn-pagina-anterior')?.disabled).toBe(true);

    clicar('btn-pagina-proxima');
    listar({ page: '1' }).flush(pagina([uber], { page: 1, totalElements: 64, totalPages: 4 }));
    await atualizar();
    expect(q('lancamento-l2')).not.toBeNull();
    expect(q('btn-pagina-2')?.getAttribute('aria-current')).toBe('page');

    clicar('btn-pagina-4');
    listar({ page: '3' }).flush(pagina([uber], { page: 3, totalElements: 64, totalPages: 4 }));
    await atualizar();
    expect(q<HTMLButtonElement>('btn-pagina-proxima')?.disabled).toBe(true);
  });

  it('MG-63 / TS-005 mês sem dados mostra a mensagem do mês, sem botão, e totais zerados', async () => {
    montar();
    await carregar([], { totais: { receitas: 0, despesas: 0, resultado: 0 } });
    expect(q('lancamentos-vazio-mes')?.textContent).toContain('Nenhum lançamento neste mês');
    expect(q('btn-limpar-filtros-vazio')).toBeNull();
    expect(q('lancamentos-vazio-filtros')).toBeNull();
    expect(q('total-receitas')?.textContent).toMatch(/R\$\s*0,00/);
    expect(q('total-despesas')?.textContent).toMatch(/R\$\s*0,00/);
    expect(q('total-resultado')?.textContent).toMatch(/R\$\s*0,00/);
  });

  it('MG-63 / TS-006 busca por descrição envia o texto à API', async () => {
    montar();
    await carregar();
    const campo = q<HTMLInputElement>('input-busca-lancamentos')!;
    expect(campo.maxLength).toBe(60);
    campo.value = ' MERC ';
    campo.dispatchEvent(new Event('input'));
    await vi.waitFor(() => listar({ busca: 'MERC' }).flush(pagina([mercado])));
    await atualizar();
    expect(q('lancamento-l1')).not.toBeNull();
    expect(q('lancamento-l2')).toBeNull();
  });

  it('MG-63 / TS-007 filtra por situação pago e pendente', async () => {
    montar();
    await carregar();
    escolher('select-filtro-situacao', 'PENDENTE');
    listar({ pago: 'false' }).flush(pagina([uber]));
    await atualizar();
    expect(q('lancamento-l2')).not.toBeNull();
    escolher('select-filtro-situacao', 'PAGO');
    listar({ pago: 'true' }).flush(pagina([mercado]));
    await atualizar();
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('MG-63 / TS-008 os totais exibidos são os devolvidos pela API para todo o filtro', async () => {
    montar();
    await carregar([mercado], {
      totalElements: 64,
      totalPages: 4,
      totais: { receitas: 9000, despesas: 5231.9, resultado: 3768.1 },
    });
    expect(q('total-receitas')?.textContent).toMatch(/R\$\s*9\.000,00/);
    expect(q('total-despesas')?.textContent).toMatch(/R\$\s*5\.231,90/);
    expect(q('total-resultado')?.textContent).toMatch(/R\$\s*3\.768,10/);
  });

  it('MG-63 / TS-009 mudar filtro ou mês volta para a página 1', async () => {
    montar();
    await carregar([mercado], { totalElements: 64, totalPages: 4 });
    clicar('btn-pagina-proxima');
    listar({ page: '1' }).flush(pagina([uber], { page: 1, totalElements: 64, totalPages: 4 }));
    await atualizar();

    escolher('select-filtro-tipo', 'DESPESA');
    listar({ tipo: 'DESPESA', page: '0' }).flush(pagina([mercado], { totalPages: 4 }));
    await atualizar();
    clicar('btn-pagina-proxima');
    listar({ page: '1' }).flush(pagina([uber], { page: 1, totalPages: 4 }));
    await atualizar();

    clicar('btn-mes-anterior');
    listar({ tipo: 'DESPESA', page: '0' }).flush(pagina([mercado]));
    await atualizar();
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('MG-63 / TS-010 filtros sem resultado mostram a mensagem com Limpar filtros', async () => {
    montar();
    await carregar();
    escolher('select-filtro-tipo', 'RECEITA');
    listar({ tipo: 'RECEITA' }).flush(
      pagina([], { totais: { receitas: 0, despesas: 0, resultado: 0 } }),
    );
    await atualizar();
    expect(q('lancamentos-vazio-filtros')?.textContent).toContain(
      'Nenhum lançamento para os filtros aplicados',
    );
    expect(q('lancamentos-vazio-mes')).toBeNull();
    expect(q('total-receitas')?.textContent).toMatch(/R\$\s*0,00/);

    clicar('btn-limpar-filtros-vazio');
    const req = http.expectOne(
      (r) => r.method === 'GET' && r.url === base && !r.params.has('tipo'),
    );
    req.flush(pagina([mercado]));
    await atualizar();
    expect(q<HTMLSelectElement>('select-filtro-tipo')?.value).toBe('');
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('MG-63 / TS-011 (MG-71) Transferir abre o diálogo T08 sem navegar', async () => {
    montar();
    await carregar();
    clicar('btn-transferir');
    http.expectOne({ method: 'GET', url: `${raiz}/contas?incluirArquivadas=false` }).flush([]);
    await atualizar();
    expect(document.querySelector('[data-testid="dialogo-transferencia"]')).not.toBeNull();
  });

  it('MG-63 / TS-012 resposta 400 da listagem mostra o erro na tela', async () => {
    montar();
    listar().flush({ detail: 'inicio depois do fim' }, { status: 400, statusText: 'Bad Request' });
    await atualizar();
    expect(q('erro-lancamentos')?.textContent).toContain(
      'Não foi possível carregar os lançamentos.',
    );
  });

  it('MG-63 / TS-014 erro 5xx mostra a mensagem e Tentar novamente recarrega', async () => {
    montar();
    listar().flush(null, { status: 500, statusText: 'erro' });
    await atualizar();
    expect(q('erro-lancamentos')?.textContent).toContain(
      'Não foi possível carregar os lançamentos.',
    );

    clicar('btn-tentar-novamente');
    await carregar([mercado]);
    expect(q('erro-lancamentos')).toBeNull();
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('MG-63 / TS-015 no celular os filtros ficam recolhidos e abrem pelo botão Filtros', async () => {
    montar(true);
    await carregar();
    expect(q('btn-filtros')?.textContent).toContain('Filtros (0)');
    expect(q('select-filtro-tipo')).toBeNull();

    clicar('chip-despesas');
    listar({ tipo: 'DESPESA' }).flush(pagina([mercado]));
    await atualizar();
    expect(q('btn-filtros')?.textContent).toContain('Filtros (1)');

    clicar('btn-filtros');
    expect(q('select-filtro-tipo')).not.toBeNull();
  });

  describe('MG-153 cabeçalho mobile', () => {
    it('no celular o cabeçalho tem só título e chip de mês, sem setas, Transferir nem Novo lançamento', async () => {
      montar(true);
      await carregar();
      const cabecalho = el.querySelector('header')!;
      expect(cabecalho.querySelector('h1')?.textContent).toContain('Lançamentos');
      expect(q('chip-mes')?.textContent).toMatch(/[A-Z][a-zç]{2} \d{4}/);
      expect(cabecalho.querySelector('[data-testid="btn-transferir"]')).toBeNull();
      expect(cabecalho.querySelector('[data-testid="btn-novo-lancamento-pagina"]')).toBeNull();
      expect(q('btn-mes-anterior')).toBeNull();
      expect(q('btn-mes-proximo')).toBeNull();
      expect(q('btn-novo-lancamento-pagina')).toBeNull();
      // Transferir fica abaixo do cabeçalho, na linha dos filtros recolhidos.
      expect(q('btn-transferir')?.parentElement).toBe(q('btn-filtros')?.parentElement);
    });

    it('o chip abre o menu e Mês anterior e Próximo mês trocam o mês e recarregam a lista', async () => {
      montar(true);
      await carregar();
      const rotuloInicial = q('chip-mes')?.textContent?.trim();

      await escolherOpcaoMes('opcao-mes-proximo');
      listar({ inicio: `${mesProximo}-01`, page: '0' }).flush(pagina([salario]));
      await atualizar();
      expect(q('chip-mes')?.textContent?.trim()).not.toBe(rotuloInicial);

      await escolherOpcaoMes('opcao-mes-anterior');
      listar({ page: '0' }).flush(pagina([mercado]));
      await atualizar();
      expect(q('chip-mes')?.textContent?.trim()).toBe(rotuloInicial);
    });

    it('Mês atual volta ao mês corrente depois de navegar', async () => {
      montar(true);
      await carregar();
      const rotuloInicial = q('chip-mes')?.textContent?.trim();
      await escolherOpcaoMes('opcao-mes-proximo');
      listar({ inicio: `${mesProximo}-01` }).flush(pagina([]));
      await atualizar();

      await escolherOpcaoMes('opcao-mes-atual');
      listar({ page: '0' }).flush(pagina([mercado]));
      await atualizar();
      expect(q('chip-mes')?.textContent?.trim()).toBe(rotuloInicial);
    });

    it('Transferir abaixo do cabeçalho abre o diálogo de transferência', async () => {
      montar(true);
      await carregar();
      clicar('btn-transferir');
      await atualizar();
      expect(document.querySelector('[data-testid="dialogo-transferencia"]')).not.toBeNull();
      for (const r of http.match(() => true)) r.flush([]);
    });

    it('no desktop mantém setas, Transferir e Novo lançamento no cabeçalho e sem chip', async () => {
      montar(false);
      await carregar();
      expect(q('chip-mes')).toBeNull();
      expect(q('btn-mes-anterior')).not.toBeNull();
      expect(q('btn-mes-proximo')).not.toBeNull();
      expect(q('btn-transferir')).not.toBeNull();
      expect(q('btn-novo-lancamento-pagina')).not.toBeNull();
      expect(q('select-filtro-tipo')).not.toBeNull();
    });
  });

  it('MG-63 mantém o botão da página abrindo o diálogo de lançamento', async () => {
    montar();
    await carregar();
    clicar('btn-novo-lancamento-pagina');
    await atualizar();
    expect(document.querySelector('[data-testid="dialogo-lancamento"]')).not.toBeNull();
    // O diálogo carrega contas e categorias próprias.
    for (const r of http.match(() => true)) r.flush([]);
  });
});

describe('MG-157 novo=1 abre o diálogo de novo lançamento', () => {
  function montarComRota(query: Record<string, string>) {
    const params = new BehaviorSubject(convertToParamMap(query));
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { queryParamMap: convertToParamMap(query) },
            queryParamMap: params.asObservable(),
          },
        },
        {
          provide: BreakpointObserver,
          useValue: {
            observe: () => of({ matches: false, breakpoints: {} }),
            isMatched: () => false,
          },
        },
      ],
    });
    const dialog = TestBed.inject(MatDialog);
    const abrir = vi
      .spyOn(dialog, 'open')
      .mockReturnValue({ afterClosed: () => of(undefined) } as never);
    const navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    TestBed.createComponent(PaginaLancamentos);
    return { abrir, navegar, params };
  }

  it('com novo=1 abre o diálogo e retira o parâmetro da URL', () => {
    const { abrir, navegar } = montarComRota({ novo: '1' });
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { novo: null }, replaceUrl: true }),
    );
  });

  it('sem novo=1 não abre o diálogo', () => {
    const { abrir, navegar } = montarComRota({});
    expect(abrir).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('MG-161 já em /lancamentos, navegar para ?novo=1 sem recriar o componente abre o diálogo', () => {
    const { abrir, navegar, params } = montarComRota({});
    expect(abrir).not.toHaveBeenCalled();

    params.next(convertToParamMap({ novo: '1' }));

    expect(abrir).toHaveBeenCalledTimes(1);
    expect(navegar).toHaveBeenCalledWith(
      [],
      expect.objectContaining({ queryParams: { novo: null }, replaceUrl: true }),
    );

    // Com o parâmetro já retirado da URL, o diálogo não reabre.
    params.next(convertToParamMap({}));
    expect(abrir).toHaveBeenCalledTimes(1);

    // Um segundo toque no + volta a abrir.
    params.next(convertToParamMap({ novo: '1' }));
    expect(abrir).toHaveBeenCalledTimes(2);
  });
});
