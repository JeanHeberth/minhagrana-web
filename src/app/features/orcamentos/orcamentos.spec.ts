import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { environment } from '../../../environments/environment';
import { Orcamento } from './orcamentos-service';
import { PaginaOrcamentos, ordenarOrcamentos, percentualInteiro } from './pagina-orcamentos';

const raiz =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';
const base = `${raiz}/orcamentos`;

const agora = new Date();
const mesAtual = `${agora.getFullYear()}-${String(agora.getMonth() + 1).padStart(2, '0')}`;
const anterior = new Date(agora.getFullYear(), agora.getMonth() - 1, 1);
const mesAnterior = `${anterior.getFullYear()}-${String(anterior.getMonth() + 1).padStart(2, '0')}`;

const categorias = [
  { id: 'c1', nome: 'Mercado', tipo: 'DESPESA', padrao: true, ativa: true },
  { id: 'c2', nome: 'Pets', tipo: 'DESPESA', padrao: false, ativa: true },
  { id: 'c3', nome: 'Salário', tipo: 'RECEITA', padrao: true, ativa: true },
  { id: 'c4', nome: 'Lazer', tipo: 'DESPESA', padrao: true, ativa: false },
];

const orc = (id: string, cat: string, nome: string, limite: number, gasto: number) => {
  const percentual = Math.round((gasto / limite) * 10000) / 100;
  return {
    id,
    categoria: { id: cat, nome },
    mes: mesAtual,
    valorLimite: limite,
    gasto,
    percentual,
    status: percentual >= 100 ? 'ESTOURADO' : percentual >= 80 ? 'ATENCAO' : 'OK',
  };
};
const mercado = orc('o1', 'c1', 'Mercado', 1000, 500);
const pets = orc('o2', 'c2', 'Pets', 200, 250);

describe('MG-79 / T11 Orçamentos', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaOrcamentos>>;
  let el: HTMLElement;
  let overlay: HTMLElement;

  async function montar(lista: unknown[] = [mercado, pets]) {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaOrcamentos);
    el = fixture.nativeElement;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
    http.expectOne({ method: 'GET', url: `${raiz}/categorias` }).flush(categorias);
    await listar(lista);
  }

  async function listar(lista: unknown[], mes = mesAtual) {
    http
      .expectOne((r) => r.method === 'GET' && r.url === base && r.params.get('mes') === mes)
      .flush(lista);
    await atualizar();
  }

  afterEach(() => {
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  const q = <T extends HTMLElement>(id: string, parent: ParentNode = el) =>
    parent.querySelector<T>(`[data-testid="${id}"]`);

  async function atualizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function clicar(id: string, parent: ParentNode = el) {
    const botao = q<HTMLElement>(id, parent);
    if (!botao) throw new Error(`Ausente: ${id}`);
    botao.click();
    fixture.detectChanges();
  }

  function digitar(id: string, valor: string) {
    const campo = q<HTMLInputElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function escolher(id: string, valor: string) {
    const campo = q<HTMLSelectElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  async function esperar(url: string, method: string): Promise<TestRequest> {
    let req!: TestRequest;
    await vi.waitFor(() => {
      req = http.expectOne({ url, method });
    });
    return req;
  }

  it('lista as categorias com gasto, limite, percentual, status e barra limitada a 100%', async () => {
    await montar();
    expect(q('orcamento-c1')?.textContent).toContain('Mercado');
    expect(q('orcamento-gasto', q('orcamento-c1')!)?.textContent).toContain('500,00');
    expect(q('orcamento-limite', q('orcamento-c1')!)?.textContent).toContain('1.000,00');
    expect(q('orcamento-percentual', q('orcamento-c1')!)?.textContent).toContain('50%');
    expect(q('orcamento-status', q('orcamento-c1')!)?.textContent?.trim()).toBe('OK');
    const barra = q('orcamento-barra', q('orcamento-c1')!)!;
    expect(barra.getAttribute('role')).toBe('progressbar');
    expect(barra.getAttribute('aria-valuenow')).toBe('50');
    expect(barra.classList).toContain('ok');

    const estourada = q('orcamento-barra', q('orcamento-c2')!)!;
    expect(estourada.classList).toContain('estourado');
    expect(estourada.getAttribute('aria-valuenow')).toBe('100');
    expect(q('orcamento-percentual', q('orcamento-c2')!)?.textContent).toContain('125%');
    expect(q('orcamento-status', q('orcamento-c2')!)?.textContent).toContain('ESTOURADO');
  });

  it('usa a cor de atenção entre 80% e 99,99%', async () => {
    await montar([orc('o3', 'c1', 'Mercado', 1000, 800)]);
    expect(q('orcamento-barra')?.classList).toContain('atencao');
    expect(q('orcamento-status')?.textContent).toContain('ATENÇÃO');
  });

  it('arredonda o percentual ao inteiro e mostra 99% de 99,5 a 99,99 com status ATENÇÃO', async () => {
    await montar([orc('o3', 'c1', 'Mercado', 10000, 9999), orc('o4', 'c2', 'Pets', 10000, 10565)]);
    const quase = q('orcamento-c1')!;
    expect(q('orcamento-percentual', quase)?.textContent?.trim()).toBe('99%');
    expect(q('orcamento-status', quase)?.textContent?.trim()).toBe('ATENÇÃO');
    expect(quase.querySelector('.situacao')?.classList).toContain('atencao');
    const estourado = q('orcamento-c2')!;
    expect(q('orcamento-percentual', estourado)?.textContent?.trim()).toBe('106%');
    expect(estourado.querySelector('.situacao')?.classList).toContain('estourado');
  });

  it('mostra o avatar decorativo sem letra e mantém Editar e Excluir após os valores', async () => {
    await montar([mercado]);
    const item = q('orcamento-c1')!;
    const avatar = item.querySelector('.avatar')!;
    expect(avatar.textContent?.trim()).toBe('');
    expect(avatar.getAttribute('aria-hidden')).toBe('true');
    expect(q('orcamento-categoria', item)?.textContent?.trim()).toBe('Mercado');
    const filhos = Array.from(item.children).map((c) => c.className.split(' ')[0]);
    expect(filhos).toEqual(['linha-topo', 'barra', 'valores', 'acoes']);
    expect(q('btn-editar-orcamento-c1', item)).not.toBeNull();
    expect(q('btn-excluir-orcamento-c1', item)).not.toBeNull();
  });

  it('estiliza o selo como no Figma e usa texto escuro em ATENÇÃO, só no percentual', async () => {
    await montar([mercado, orc('o3', 'c3', 'Casa', 1000, 800), pets]);
    const selo = (id: string) => getComputedStyle(q('orcamento-status', q(id)!)!);
    const percentual = (id: string) => getComputedStyle(q('orcamento-percentual', q(id)!)!).color;
    const ok = selo('orcamento-c1');
    expect([ok.borderRadius, ok.paddingLeft, ok.paddingTop]).toEqual(['16px', '12px', '6px']);
    expect(ok.color).toBe('rgb(46, 125, 50)');
    expect(selo('orcamento-c3').color).toBe('rgb(122, 82, 0)');
    expect(percentual('orcamento-c1')).toBe('rgb(46, 125, 50)');
    expect(percentual('orcamento-c3')).toBe('rgb(122, 82, 0)');
    expect(percentual('orcamento-c2')).toBe('rgb(198, 40, 40)');
  });

  it('aplica números tabulares nos valores e tipografia pequena em Editar e Excluir', async () => {
    await montar([mercado]);
    const item = q('orcamento-c1')!;
    const valores = getComputedStyle(item.querySelector('.valores')!);
    expect(valores.fontVariantNumeric).toContain('tabular-nums');
    expect(valores.fontSize).toBe('12px');
    const avatar = getComputedStyle(item.querySelector('.avatar')!);
    expect([avatar.width, avatar.height]).toEqual(['28px', '28px']);
    const editar = getComputedStyle(q('btn-editar-orcamento-c1', item)!);
    expect(editar.fontSize).toBe('12px');
    expect(editar.fontWeight).toBe('600');
  });

  it('mostra o mês na pílula (por extenso no desktop, abreviado no mobile) e mantém a troca de mês', async () => {
    await montar([]);
    const pilula = q('mes-atual')!;
    expect(pilula.querySelector('.mes-curto')?.textContent?.trim()).toMatch(
      /^[A-Z][a-zç]{2} \d{4}$/,
    );
    expect(pilula.querySelector('.mes-longo')?.textContent?.trim()).toMatch(
      /^[A-ZÇ][a-zç]+ \d{4}$/,
    );
    expect(pilula.getAttribute('aria-label')).toMatch(/^[A-ZÇ][a-zç]+ \d{4}$/);
    const estilo = getComputedStyle(pilula);
    expect([estilo.fontSize, estilo.fontWeight, estilo.borderRadius]).toEqual([
      '12px',
      '500',
      '16px',
    ]);
    expect(getComputedStyle(q('pagina-orcamentos')!.querySelector('h1')!).fontSize).toBe('26px');
    const antes = pilula.textContent;
    clicar('btn-mes-proximo');
    await atualizar();
    expect(q('mes-atual')?.textContent).not.toBe(antes);
    http.expectOne((r) => r.url === base && r.params.get('mes') !== mesAtual).flush([]);
  });

  it('percentualInteiro arredonda nas bordas', () => {
    const casos: [number, number][] = [
      [0, 0],
      [92.4, 92],
      [92.5, 93],
      [99.49, 99],
      [99.5, 99],
      [99.99, 99],
      [100, 100],
      [105.65, 106],
    ];
    for (const [entrada, esperado] of casos) {
      expect(percentualInteiro(entrada), String(entrada)).toBe(esperado);
    }
  });

  it('mostra o estado vazio e o erro com nova tentativa', async () => {
    await montar([]);
    expect(q('orcamentos-vazio')).not.toBeNull();

    clicar('btn-mes-proximo');
    await atualizar();
    http
      .expectOne((r) => r.url === base && r.params.get('mes') !== mesAtual)
      .flush(null, { status: 500, statusText: 'erro' });
    await atualizar();
    expect(q('erro-orcamentos')).not.toBeNull();
    clicar('btn-tentar-novamente');
    http.expectOne((r) => r.url === base).flush([]);
    await atualizar();
    expect(q('orcamentos-vazio')).not.toBeNull();
  });

  it('troca de mês e consulta o mês escolhido', async () => {
    await montar();
    clicar('btn-mes-anterior');
    await listar([], mesAnterior);
    expect(q('orcamentos-vazio')).not.toBeNull();
    expect(q('orcamento-c1')).toBeNull();
  });

  it('cria um orçamento só com categorias de despesa ativas e sem orçamento no mês', async () => {
    await montar([mercado]);
    clicar('btn-novo-orcamento');
    await atualizar();
    const opcoes = Array.from(q<HTMLSelectElement>('select-categoria-orcamento')!.options).map(
      (o) => o.textContent?.trim(),
    );
    expect(opcoes).toEqual(['Selecione', 'Pets']);

    clicar('btn-salvar-orcamento');
    await atualizar();
    expect(q('erro-categoria-orcamento')).not.toBeNull();
    expect(q('erro-limite-orcamento')?.textContent).toContain('maior que zero');

    escolher('select-categoria-orcamento', 'c2');
    digitar('input-limite-orcamento', '35000');
    expect(q<HTMLInputElement>('input-limite-orcamento')!.value).toContain('350,00');
    clicar('btn-salvar-orcamento');
    const req = await esperar(base, 'POST');
    expect(req.request.body).toEqual({ categoriaId: 'c2', mes: mesAtual, valorLimite: 350 });
    req.flush(orc('o2', 'c2', 'Pets', 350, 0), { status: 201, statusText: 'Created' });
    await atualizar();
    await listar([mercado, orc('o2', 'c2', 'Pets', 350, 0)]);
    expect(q('form-orcamento')).toBeNull();
    expect(q('aviso-orcamento')?.textContent).toContain('Orçamento criado');
    expect(q('orcamento-c2')).not.toBeNull();
  });

  it('recusa limite zero sem chamar a API', async () => {
    await montar([]);
    clicar('btn-novo-orcamento');
    await atualizar();
    escolher('select-categoria-orcamento', 'c1');
    digitar('input-limite-orcamento', '0');
    clicar('btn-salvar-orcamento');
    await atualizar();
    expect(q('erro-limite-orcamento')?.textContent).toContain('maior que zero');
  });

  it('mostra a mensagem do 409 e do 422 ao criar', async () => {
    await montar([]);
    clicar('btn-novo-orcamento');
    await atualizar();
    escolher('select-categoria-orcamento', 'c1');
    digitar('input-limite-orcamento', '10000');
    clicar('btn-salvar-orcamento');
    (await esperar(base, 'POST')).flush(null, { status: 409, statusText: 'conflito' });
    await atualizar();
    expect(q('erro-form-orcamento')?.textContent).toContain('Já existe um orçamento');
    await listar([mercado]);

    clicar('btn-salvar-orcamento');
    (await esperar(base, 'POST')).flush(null, { status: 422, statusText: 'regra' });
    await atualizar();
    expect(q('erro-form-orcamento')?.textContent).toContain('categorias de despesa');
  });

  it('edita só o limite', async () => {
    await montar();
    clicar('btn-editar-orcamento-c1');
    await atualizar();
    expect(q<HTMLSelectElement>('select-categoria-orcamento')!.disabled).toBe(true);
    expect(q<HTMLInputElement>('input-limite-orcamento')!.value).toContain('1.000,00');
    digitar('input-limite-orcamento', '150000');
    clicar('btn-salvar-orcamento');
    const req = await esperar(`${base}/o1`, 'PUT');
    expect(req.request.body).toEqual({ valorLimite: 1500 });
    req.flush(orc('o1', 'c1', 'Mercado', 1500, 500));
    await atualizar();
    await listar([orc('o1', 'c1', 'Mercado', 1500, 500), pets]);
    expect(q('aviso-orcamento')?.textContent).toContain('atualizado');
    expect(q('orcamento-limite', q('orcamento-c1')!)?.textContent).toContain('1.500,00');
  });

  it('exclui só depois de confirmar', async () => {
    await montar();
    clicar('btn-excluir-orcamento-c1');
    await atualizar();
    clicar('btn-cancelar-exclusao-orcamento', overlay);
    await atualizar();
    http.expectNone(`${base}/o1`);

    clicar('btn-excluir-orcamento-c1');
    await atualizar();
    clicar('btn-confirmar-exclusao-orcamento', overlay);
    (await esperar(`${base}/o1`, 'DELETE')).flush(null, { status: 204, statusText: 'ok' });
    await atualizar();
    await listar([pets]);
    expect(q('orcamento-c1')).toBeNull();
    expect(q('aviso-orcamento')?.textContent).toContain('excluído');
  });

  it('copia o mês anterior para o mês exibido', async () => {
    await montar([]);
    clicar('btn-copiar-mes-anterior');
    const req = http.expectOne(
      (r) =>
        r.method === 'POST' &&
        r.url === `${base}/copiar` &&
        r.params.get('de') === mesAnterior &&
        r.params.get('para') === mesAtual,
    );
    req.flush([mercado, pets], { status: 201, statusText: 'Created' });
    await atualizar();
    await listar([mercado, pets]);
    expect(q('aviso-orcamento')?.textContent).toContain('2 orçamentos copiados');
    expect(q('orcamento-c1')).not.toBeNull();
  });

  it('avisa quando nada é copiado e quando a cópia falha', async () => {
    await montar([mercado]);
    clicar('btn-copiar-mes-anterior');
    http.expectOne((r) => r.url === `${base}/copiar`).flush([], { status: 201, statusText: 'ok' });
    await atualizar();
    await listar([mercado]);
    expect(q('aviso-orcamento')?.textContent).toContain('Nenhum orçamento novo');

    clicar('btn-copiar-mes-anterior');
    http
      .expectOne((r) => r.url === `${base}/copiar`)
      .flush(null, { status: 400, statusText: 'erro' });
    await atualizar();
    expect(q('erro-acao-orcamento')).not.toBeNull();
  });

  it('ordena por gravidade (ESTOURADO, ATENCAO, OK) e por nome dentro de cada status', async () => {
    const lista = [
      orc('o1', 'c1', 'Mercado', 1000, 100),
      orc('o2', 'c2', 'Transporte', 100, 90),
      orc('o3', 'c3', 'Água', 100, 120),
      orc('o4', 'c4', 'Lazer', 100, 100),
      orc('o5', 'c5', 'Casa', 100, 85),
      orc('o6', 'c6', 'Educação', 1000, 0),
    ];
    await montar(lista);
    const ids = Array.from(el.querySelectorAll('[data-testid="orcamentos-lista"] > li')).map((li) =>
      li.getAttribute('data-testid'),
    );
    expect(ids).toEqual([
      'orcamento-c3', // Água (ESTOURADO)
      'orcamento-c4', // Lazer (ESTOURADO)
      'orcamento-c5', // Casa (ATENCAO)
      'orcamento-c2', // Transporte (ATENCAO)
      'orcamento-c6', // Educação (OK)
      'orcamento-c1', // Mercado (OK)
    ]);
  });

  it('ordenarOrcamentos não altera a lista original e ignora acentos e caixa', () => {
    const lista = [orc('a', 'x', 'zebra', 100, 10), orc('b', 'y', 'Ágata', 100, 10)];
    const ordenada = ordenarOrcamentos(lista as Orcamento[]);
    expect(ordenada.map((o) => o.id)).toEqual(['b', 'a']);
    expect(lista.map((o) => o.id)).toEqual(['a', 'b']);
  });
});
