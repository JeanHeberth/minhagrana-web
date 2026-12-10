import { DOWN_ARROW, ESCAPE } from '@angular/cdk/keycodes';
import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PaginaContas } from './pagina-contas';

const base =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1/contas'
    : environment.apiUrl + '/api/v1/contas';

const corrente = {
  id: '665f1c2a9b1e8a3d4c5b6a10',
  nome: 'Conta Corrente Exemplo',
  tipo: 'CORRENTE',
  saldoInicial: 1000,
  saldoAtual: 1500.5,
  cor: '#12805C',
  arquivada: false,
};
const carteira = {
  id: '665f1c2a9b1e8a3d4c5b6a11',
  nome: 'Carteira Exemplo',
  tipo: 'CARTEIRA',
  saldoInicial: 50,
  saldoAtual: 49.5,
  cor: '#3366CC',
  arquivada: false,
};
const antiga = {
  id: '665f1c2a9b1e8a3d4c5b6a12',
  nome: 'Poupança Antiga',
  tipo: 'POUPANCA',
  saldoInicial: 10,
  saldoAtual: 10,
  cor: '#999999',
  arquivada: true,
};

const nb = (texto: string | null | undefined) => (texto ?? '').replace(/\u00a0/g, ' ');

describe('MG-51 / T09 Contas', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaContas>>;
  let el: HTMLElement;
  let overlay: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaContas);
    el = fixture.nativeElement;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  const q = <T extends HTMLElement>(id: string, raiz: ParentNode = el) =>
    raiz.querySelector<T>(`[data-testid="${id}"]`);

  async function atualizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  function listar(incluir = 'false'): TestRequest {
    return http.expectOne({ method: 'GET', url: `${base}?incluirArquivadas=${incluir}` });
  }

  async function carregar(contas: unknown[] = [corrente, carteira]) {
    listar().flush(contas);
    await atualizar();
  }

  function digitar(id: string, valor: string, raiz: ParentNode = el) {
    const campo = q<HTMLInputElement>(id, raiz);
    if (!campo) throw new Error(`Ausente: ${id}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function selecionar(id: string, valor: string) {
    const campo = q<HTMLSelectElement>(id);
    if (!campo) throw new Error(`Ausente: ${id}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function clicar(id: string, raiz: ParentNode = el) {
    const botao = q<HTMLElement>(id, raiz);
    if (!botao) throw new Error(`Ausente: ${id}`);
    botao.click();
    fixture.detectChanges();
  }

  function alternarFiltro() {
    q<HTMLInputElement>('filtro-arquivadas')?.querySelector('input')?.click();
    fixture.detectChanges();
  }

  async function abrirMenu(id: string) {
    clicar(`btn-menu-conta-${id}`);
    await atualizar();
    const menu = overlay.querySelector<HTMLElement>('[role="menu"]');
    expect(menu?.getAttribute('role')).toBe('menu');
    return menu!;
  }

  async function acionarMenu(id: string, acao: string) {
    clicar(`btn-${acao}-${id}`, await abrirMenu(id));
    await atualizar();
  }

  async function esperarRequisicao(url: string, method: string) {
    let req!: TestRequest;
    await vi.waitFor(() => {
      req = http.expectOne({ url, method });
    });
    return req;
  }

  it('mostra carregando e depois os cartões com tipo, saldo atual e o saldo total', async () => {
    expect(q('contas-carregando')).not.toBeNull();
    await carregar();
    expect(q('contas-carregando')).toBeNull();
    const cartao = q(`cartao-conta-${corrente.id}`);
    expect(cartao?.textContent).toContain('Conta Corrente Exemplo');
    expect(cartao?.textContent).toContain('Conta corrente');
    expect(nb(q(`saldo-conta-${corrente.id}`)?.textContent)).toContain('R$ 1.500,50');
    expect(nb(q('saldo-total')?.textContent)).toContain('R$ 1.550,00');
  });

  it('TS-008 mostra o estado vazio com a ação de criar a primeira conta', async () => {
    await carregar([]);
    expect(q('contas-vazio')).not.toBeNull();
    expect(q('btn-nova-conta-vazio')).not.toBeNull();
  });

  it('MG-125 agrupa o filtro com o total e identifica os saldos de cada conta', async () => {
    await carregar([corrente, { ...carteira, saldoAtual: -1600 }]);
    const resumo = q('resumo-contas');
    expect(resumo?.textContent ?? '').toContain('Saldo total das contas');
    expect(resumo?.contains(q('filtro-arquivadas'))).toBe(true);
    expect(q('saldo-total', resumo!)?.classList.contains('saldo-negativo')).toBe(true);

    const cartao = q(`cartao-conta-${carteira.id}`);
    expect(cartao?.textContent).toContain('Saldo atual');
    const saldo = q(`saldo-conta-${carteira.id}`);
    expect(saldo?.tagName).toBe('STRONG');
    expect(saldo?.classList.contains('saldo-negativo')).toBe(true);
    expect(q(`saldo-conta-${corrente.id}`)?.classList.contains('saldo-negativo')).toBe(false);
  });

  it('MG-125 mostra as ações em um menu identificado pelo nome da conta', async () => {
    await carregar();
    const gatilho = q(`btn-menu-conta-${corrente.id}`);
    expect(gatilho?.getAttribute('aria-label')).toBe(`Ações de ${corrente.nome}`);
    expect(gatilho?.getAttribute('aria-haspopup')).toBe('menu');
    expect(gatilho?.getAttribute('aria-expanded')).toBe('false');
    expect(q(`btn-editar-${corrente.id}`)).toBeNull();
    const menu = await abrirMenu(corrente.id);
    expect(menu.getAttribute('aria-label')).toBe(`Ações de ${corrente.nome}`);
    expect(gatilho?.getAttribute('aria-expanded')).toBe('true');
    expect(gatilho?.getAttribute('aria-controls')).toBe(menu.id);
    expect(
      Array.from(menu.querySelectorAll('[role="menuitem"]'), (item) => item.textContent?.trim()),
    ).toEqual(['Editar', 'Arquivar', 'Excluir']);
  });

  it('MG-125 move o foco entre ações e volta ao gatilho com Escape', async () => {
    await carregar();
    const menu = await abrirMenu(corrente.id);
    expect(document.activeElement).toBe(q(`btn-editar-${corrente.id}`, menu));

    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', keyCode: DOWN_ARROW, bubbles: true }),
    );
    expect(document.activeElement).toBe(q(`btn-arquivar-${corrente.id}`, menu));

    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', keyCode: ESCAPE, bubbles: true }),
    );
    await atualizar();
    const gatilho = q(`btn-menu-conta-${corrente.id}`);
    expect(gatilho?.getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(gatilho);
  });

  it('mostra erro de consulta com nova tentativa', async () => {
    listar().flush({}, { status: 500, statusText: 'Server Error' });
    await atualizar();
    expect(q('erro-contas')).not.toBeNull();
    clicar('btn-tentar-novamente');
    listar().flush([corrente]);
    await atualizar();
    expect(q(`cartao-conta-${corrente.id}`)).not.toBeNull();
  });

  it('TS-005 filtro "mostrar arquivadas" consulta com incluirArquivadas=true e exclui arquivadas do total', async () => {
    await carregar();
    alternarFiltro();
    listar('true').flush([corrente, carteira, antiga]);
    await atualizar();
    expect(q(`cartao-conta-${antiga.id}`)?.textContent).toContain('Arquivada');
    const menu = await abrirMenu(antiga.id);
    expect(q(`btn-desarquivar-${antiga.id}`, menu)).not.toBeNull();
    expect(q(`btn-arquivar-${antiga.id}`, menu)).toBeNull();
    expect(nb(q('saldo-total')?.textContent)).toContain('R$ 1.550,00');
  });

  it('MG-129 move o foco de Nova conta para o campo Nome após abrir o formulário', async () => {
    await carregar();
    q('btn-nova-conta')!.focus();
    clicar('btn-nova-conta');
    await atualizar();

    const nome = q('input-nome-conta');
    expect(nome).not.toBeNull();
    expect(document.activeElement).toBe(nome);
  });

  it('TS-001 cria a conta com o saldo inicial mascarado e mostra o cartão com o saldo', async () => {
    await carregar([]);
    clicar('btn-nova-conta-vazio');
    digitar('input-nome-conta', ' Conta Nova ');
    selecionar('select-tipo-conta', 'POUPANCA');
    digitar('input-saldo-inicial', '150050');
    expect(nb(q<HTMLInputElement>('input-saldo-inicial')?.value)).toBe('R$ 1.500,50');
    clicar('btn-salvar-conta');
    const req = http.expectOne({ url: base, method: 'POST' });
    expect(req.request.body).toEqual({
      nome: 'Conta Nova',
      tipo: 'POUPANCA',
      saldoInicial: 1500.5,
      cor: '#12805c',
    });
    req.flush({
      ...corrente,
      id: 'novo1',
      nome: 'Conta Nova',
      tipo: 'POUPANCA',
      saldoAtual: 1500.5,
    });
    listar().flush([
      { ...corrente, id: 'novo1', nome: 'Conta Nova', tipo: 'POUPANCA', saldoAtual: 1500.5 },
    ]);
    await atualizar();
    expect(q('form-conta')).toBeNull();
    expect(nb(q('saldo-conta-novo1')?.textContent)).toContain('R$ 1.500,50');
  });

  it('valida nome e saldo inicial sem enviar', async () => {
    await carregar([]);
    clicar('btn-nova-conta-vazio');
    clicar('btn-salvar-conta');
    http.expectNone({ method: 'POST' });
    expect(el.textContent).toContain('Informe o nome da conta.');
    expect(el.textContent).toContain('Informe o saldo inicial.');
  });

  it.each([
    { fluxo: 'criação', metodo: 'POST', url: base, teclas: '-25000', valor: -250 },
    {
      fluxo: 'edição',
      metodo: 'PUT',
      url: `${base}/${corrente.id}`,
      teclas: '-30000',
      valor: -300,
    },
  ])('MG-124 mantém o sinal digitado na $fluxo', async ({ metodo, url, teclas, valor }) => {
    await carregar();
    if (metodo === 'PUT') {
      await acionarMenu(corrente.id, 'editar');
    } else {
      clicar('btn-nova-conta');
      digitar('input-nome-conta', 'Cartão QA');
    }
    selecionar('select-tipo-conta', 'CARTAO_CREDITO');
    digitar('input-saldo-inicial', '');

    const saldo = q<HTMLInputElement>('input-saldo-inicial')!;
    const [sinal, ...digitos] = teclas;
    saldo.value = sinal;
    saldo.dispatchEvent(new Event('input'));
    expect(saldo.value).toBe('-');
    clicar('btn-salvar-conta');
    http.expectNone({ method: metodo, url });
    expect(el.textContent).toContain('Informe o saldo inicial.');

    for (const digito of digitos) {
      saldo.value += digito;
      saldo.dispatchEvent(new Event('input'));
    }
    expect(nb(saldo.value)).toBe(`-R$ ${Math.abs(valor)},00`);
    clicar('btn-salvar-conta');
    const req = http.expectOne({ method: metodo, url });
    expect(req.request.body).toMatchObject({ saldoInicial: valor });
  });

  it('MG-124 permite escolher e remover o sinal pelo botão do campo numérico', async () => {
    await carregar([]);
    clicar('btn-nova-conta-vazio');
    const saldo = q<HTMLInputElement>('input-saldo-inicial')!;
    const botao = q('btn-alternar-sinal-saldo')!;
    expect(saldo.inputMode).toBe('numeric');
    expect(botao.getAttribute('aria-pressed')).toBe('false');

    clicar('btn-alternar-sinal-saldo');
    expect(saldo.value).toBe('-');
    expect(botao.getAttribute('aria-pressed')).toBe('true');
    digitar('input-saldo-inicial', `${saldo.value}1`);
    expect(nb(saldo.value)).toBe('-R$ 0,01');

    clicar('btn-alternar-sinal-saldo');
    expect(nb(saldo.value)).toBe('R$ 0,01');
    expect(botao.getAttribute('aria-pressed')).toBe('false');
  });

  it('TS-007 nome duplicado (409) na criação mostra o erro junto ao campo nome', async () => {
    await carregar([]);
    clicar('btn-nova-conta-vazio');
    digitar('input-nome-conta', 'Repetida');
    digitar('input-saldo-inicial', '100');
    clicar('btn-salvar-conta');
    http
      .expectOne({ url: base, method: 'POST' })
      .flush({ detail: 'x' }, { status: 409, statusText: 'Conflict' });
    await atualizar();
    expect(q('erro-nome-conta')?.textContent).toContain('Já existe uma conta com este nome.');
    expect(q('form-conta')).not.toBeNull();
  });

  it('TS-002 edita a conta preenchendo o formulário e atualiza os dados', async () => {
    await carregar();
    await acionarMenu(corrente.id, 'editar');
    expect(document.activeElement).toBe(q('input-nome-conta'));
    expect(q<HTMLInputElement>('input-nome-conta')?.value).toBe(corrente.nome);
    expect(nb(q<HTMLInputElement>('input-saldo-inicial')?.value)).toBe('R$ 1.000,00');
    digitar('input-nome-conta', 'Corrente Renomeada');
    clicar('btn-salvar-conta');
    const req = http.expectOne({ url: `${base}/${corrente.id}`, method: 'PUT' });
    expect(req.request.body).toMatchObject({
      nome: 'Corrente Renomeada',
      tipo: 'CORRENTE',
      saldoInicial: 1000,
    });
    req.flush({ ...corrente, nome: 'Corrente Renomeada' });
    listar().flush([{ ...corrente, nome: 'Corrente Renomeada' }, carteira]);
    await atualizar();
    expect(q(`cartao-conta-${corrente.id}`)?.textContent).toContain('Corrente Renomeada');
    expect(document.activeElement).toBe(q(`btn-menu-conta-${corrente.id}`));
  });

  it('cancelar o formulário não chama a API', async () => {
    await carregar();
    clicar('btn-nova-conta');
    clicar('btn-cancelar-conta');
    expect(q('form-conta')).toBeNull();
    http.expectNone({ method: 'POST' });
  });

  it('TS-003 arquiva a conta, que some da lista, e desarquiva pelo filtro', async () => {
    await carregar();
    await acionarMenu(carteira.id, 'arquivar');
    http
      .expectOne({ url: `${base}/${carteira.id}/arquivar`, method: 'PATCH' })
      .flush(null, { status: 204, statusText: 'No Content' });
    listar().flush([corrente]);
    await atualizar();
    expect(q(`cartao-conta-${carteira.id}`)).toBeNull();

    alternarFiltro();
    listar('true').flush([corrente, { ...carteira, arquivada: true }]);
    await atualizar();
    await acionarMenu(carteira.id, 'desarquivar');
    http
      .expectOne({ url: `${base}/${carteira.id}/desarquivar`, method: 'PATCH' })
      .flush(null, { status: 204, statusText: 'No Content' });
    listar('true').flush([corrente, carteira]);
    await atualizar();
    expect(q(`btn-arquivar-${carteira.id}`, await abrirMenu(carteira.id))).not.toBeNull();
  });

  async function pedirExclusao(id: string) {
    await acionarMenu(id, 'excluir');
    await atualizar();
    const dialogo = document.querySelector<HTMLElement>(
      '[data-testid="dialogo-confirmar-exclusao"]',
    );
    if (!dialogo) throw new Error('Diálogo ausente');
    return dialogo;
  }

  it('TS-006 cancelar a confirmação de exclusão não chama a API', async () => {
    await carregar();
    const d = await pedirExclusao(carteira.id);
    clicar('btn-cancelar-exclusao-conta', d);
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="dialogo-confirmar-exclusao"]')).toBeNull(),
    );
    expect(document.activeElement).toBe(q(`btn-menu-conta-${carteira.id}`));
    http.expectNone({ method: 'DELETE' });
  });

  it('TS-006 exclui conta sem lançamentos (204) após confirmar e atualiza a lista', async () => {
    await carregar();
    const d = await pedirExclusao(carteira.id);
    clicar('btn-confirmar-exclusao-conta', d);
    (await esperarRequisicao(`${base}/${carteira.id}`, 'DELETE')).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await vi.waitFor(() => listar());
  });

  it('TS-004 exclusão com lançamentos (409) mostra a mensagem e oferece arquivar', async () => {
    await carregar();
    const d = await pedirExclusao(corrente.id);
    clicar('btn-confirmar-exclusao-conta', d);
    (await esperarRequisicao(`${base}/${corrente.id}`, 'DELETE')).flush(
      { detail: 'x' },
      { status: 409, statusText: 'Conflict' },
    );
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(q('aviso-conflito-exclusao')).not.toBeNull();
    });
    expect(q('aviso-conflito-exclusao')?.textContent).toContain('lançamentos');
    clicar('btn-arquivar-no-conflito');
    http
      .expectOne({ url: `${base}/${corrente.id}/arquivar`, method: 'PATCH' })
      .flush(null, { status: 204, statusText: 'No Content' });
    listar().flush([carteira]);
    await atualizar();
    expect(q('aviso-conflito-exclusao')).toBeNull();
    expect(q(`cartao-conta-${corrente.id}`)).toBeNull();
  });

  it('TS-007 nome duplicado (409) na edição mostra o erro junto ao campo nome e limpa ao digitar', async () => {
    await carregar();
    await acionarMenu(carteira.id, 'editar');
    digitar('input-nome-conta', corrente.nome);
    clicar('btn-salvar-conta');
    http
      .expectOne({ url: `${base}/${carteira.id}`, method: 'PUT' })
      .flush({ detail: 'x' }, { status: 409, statusText: 'Conflict' });
    await atualizar();
    expect(q('erro-nome-conta')?.textContent).toContain('Já existe uma conta com este nome.');
    expect(q('form-conta')).not.toBeNull();
    digitar('input-nome-conta', 'Outro Nome');
    expect(q('erro-nome-conta')).toBeNull();
  });

  it('TS-006 arquivar e desarquivar não abrem diálogo de confirmação', async () => {
    await carregar();
    await acionarMenu(corrente.id, 'arquivar');
    expect(document.querySelector('[data-testid="dialogo-confirmar-exclusao"]')).toBeNull();
    http
      .expectOne({ url: `${base}/${corrente.id}/arquivar`, method: 'PATCH' })
      .flush(null, { status: 204, statusText: 'No Content' });
    listar().flush([carteira]);
    await atualizar();
  });

  it('TS-005 saldo total ignora arquivadas sem e com o filtro e iguala a soma dos saldoAtual', async () => {
    await carregar([corrente, carteira]);
    expect(nb(q('saldo-total')?.textContent)).toContain('R$ 1.550,00');
    alternarFiltro();
    listar('true').flush([corrente, carteira, antiga]);
    await atualizar();
    expect(nb(q('saldo-total')?.textContent)).toContain('R$ 1.550,00');
  });
});
