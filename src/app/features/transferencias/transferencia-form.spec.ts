import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PaginaLancamentos } from '../lancamentos/pagina-lancamentos';

const api =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';

const contas = [
  { id: 'c1', nome: 'Nubank', tipo: 'CORRENTE', saldoInicial: 0, saldoAtual: 0, arquivada: false },
  {
    id: 'c2',
    nome: 'Poupança',
    tipo: 'POUPANCA',
    saldoInicial: 0,
    saldoAtual: 0,
    arquivada: false,
  },
  { id: 'c3', nome: 'Antiga', tipo: 'POUPANCA', saldoInicial: 0, saldoAtual: 0, arquivada: true },
];
const lado = (id: string, tipo: string, conta: string) => ({
  id,
  tipo,
  descricao: 'Reserva',
  valor: 500,
  data: '2027-01-08',
  pago: true,
  conta: { id: conta, nome: conta },
  transferenciaId: 't1',
});
const criada = {
  id: 't1',
  saida: lado('l1', 'DESPESA', 'c1'),
  entrada: lado('l2', 'RECEITA', 'c2'),
};
const vazia = {
  content: [],
  page: 0,
  size: 20,
  totalElements: 0,
  totalPages: 0,
  totais: { receitas: 0, despesas: 0, resultado: 0 },
};

describe('MG-71 diálogo de transferência (T08)', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaLancamentos>>;
  let overlay: HTMLElement;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaLancamentos);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
    for (const r of http.match(() => true)) {
      r.flush(r.request.url.endsWith('/lancamentos') ? vazia : []);
    }
    await atualizar();
    q<HTMLElement>('btn-transferir', fixture.nativeElement)!.click();
    await atualizar();
    http.expectOne(`${api}/contas?incluirArquivadas=false`).flush(contas);
    await atualizar();
  });

  afterEach(() => {
    for (const r of http.match((req) => req.url.endsWith('/lancamentos') && req.method === 'GET')) {
      r.flush(vazia);
    }
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  const q = <T extends HTMLElement>(id: string, raiz: ParentNode = overlay) =>
    raiz.querySelector<T>(`[data-testid="${id}"]`);

  async function atualizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function fechado() {
    await vi.waitFor(() => expect(q('dialogo-transferencia')).toBeNull());
    fixture.detectChanges();
  }

  function digitar(id: string, valor: string) {
    const campo = q<HTMLInputElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function selecionar(id: string, valor: string) {
    const campo = q<HTMLSelectElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  async function transferir() {
    q<HTMLElement>('btn-salvar-transferencia')!.click();
    await atualizar();
    return http.expectOne({ method: 'POST', url: `${api}/transferencias` });
  }

  function preencher(origem = 'c1', destino = 'c2') {
    digitar('input-valor-transferencia', '50000');
    selecionar('select-origem-transferencia', origem);
    selecionar('select-destino-transferencia', destino);
    digitar('input-data-transferencia', '2027-01-08');
  }

  it('MG-214 / CA1 o título do diálogo é Inter Bold 20 px (a cor var(--mg-texto) e a media query de 599 px não resolvem no jsdom)', () => {
    const titulo = q('dialogo-transferencia')!.querySelector('h2')!;
    const estilo = getComputedStyle(titulo);
    expect(titulo.textContent).toContain('Transferir entre contas');
    expect(estilo.fontSize).toBe('20px');
    expect(estilo.fontWeight).toBe('700');
  });

  it('MG-151 apresenta o cabeçalho e a sequência de campos do T08', () => {
    const dialogo = q('dialogo-transferencia')!;
    expect(dialogo.querySelector('h2')?.textContent?.trim()).toBe('Transferir entre contas');
    expect(q('subtitulo-transferencia')?.textContent?.trim()).toBe(
      'Move dinheiro entre suas contas. Não conta como receita nem despesa.',
    );
    expect(
      Array.from(dialogo.querySelectorAll('select, input'), (campo) =>
        campo.getAttribute('formControlName'),
      ),
    ).toEqual(['contaOrigemId', 'contaDestinoId', 'valor', 'data', 'descricao']);
  });

  it('lista só contas ativas em origem e destino', () => {
    for (const id of ['select-origem-transferencia', 'select-destino-transferencia']) {
      const nomes = Array.from(q<HTMLSelectElement>(id)!.options).map((o) => o.textContent!.trim());
      expect(nomes).toEqual(['Selecione', 'Nubank', 'Poupança']);
    }
  });

  it('envia a transferência, fecha o diálogo e recarrega a lista', async () => {
    preencher();
    digitar('input-descricao-transferencia', 'Reserva');
    const req = await transferir();
    expect(req.request.body).toEqual({
      contaOrigemId: 'c1',
      contaDestinoId: 'c2',
      valor: 500,
      data: '2027-01-08',
      descricao: 'Reserva',
    });
    req.flush(criada, { status: 201, statusText: 'Created' });
    await atualizar();
    await fechado();
    expect(q('transferencia-registrada', fixture.nativeElement)).not.toBeNull();
    // A lista é recarregada (o afterEach responde ao GET).
    expect(
      http.match((r) => r.url.endsWith('/lancamentos') && r.method === 'GET').length,
    ).toBeGreaterThan(0);
  });

  it('sem descrição não envia o campo, a API usa o padrão', async () => {
    preencher();
    const req = await transferir();
    expect(req.request.body.descricao).toBeUndefined();
    req.flush(criada, { status: 201, statusText: 'Created' });
  });

  it('422 de mesma conta aparece no formulário e o diálogo continua aberto', async () => {
    preencher('c1', 'c1');
    const req = await transferir();
    expect(req.request.body.contaOrigemId).toBe(req.request.body.contaDestinoId);
    req.flush(
      { detail: 'Origem e destino devem ser contas diferentes.' },
      { status: 422, statusText: 'Unprocessable Entity' },
    );
    await atualizar();
    const erro = q('erro-geral-transferencia')!;
    expect(erro.textContent).toContain('Origem e destino devem ser contas diferentes.');
    expect(erro.getAttribute('role')).toBe('alert');
    expect(q('dialogo-transferencia')).not.toBeNull();
  });

  it('400 por campo marca o campo e some ao editar', async () => {
    const req = await transferir();
    req.flush(
      {
        erros: [
          { campo: 'valor', mensagem: 'Informe o valor.' },
          { campo: 'contaOrigemId', mensagem: 'Informe a conta de origem.' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await atualizar();
    expect(q('erro-valor-transferencia')!.textContent).toContain('Informe o valor.');
    expect(q('erro-origem-transferencia')!.textContent).toContain('Informe a conta de origem.');
    digitar('input-valor-transferencia', '100');
    expect(q('erro-valor-transferencia')?.textContent ?? '').not.toContain('Informe o valor.');
  });

  it('404 mostra o detalhe e falha de rede mostra a mensagem geral', async () => {
    preencher();
    const req = await transferir();
    req.flush({ detail: 'Conta não encontrada.' }, { status: 404, statusText: 'Not Found' });
    await atualizar();
    expect(q('erro-geral-transferencia')!.textContent).toContain('Conta não encontrada.');
    const outra = await transferir();
    outra.flush(null, { status: 500, statusText: 'Server Error' });
    await atualizar();
    expect(q('erro-geral-transferencia')!.textContent).toContain(
      'Não foi possível transferir. Tente novamente.',
    );
  });

  it('Cancelar fecha sem chamar a API', async () => {
    q<HTMLElement>('btn-cancelar-transferencia')!.click();
    await fechado();
    http.expectNone({ method: 'POST', url: `${api}/transferencias` });
  });
});

describe('MG-71 carga de contas do diálogo', () => {
  it('erro ao carregar contas mostra Tentar novamente e bloqueia o envio', async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    const http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(PaginaLancamentos);
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
    for (const r of http.match(() => true)) {
      r.flush(r.request.url.endsWith('/lancamentos') ? vazia : []);
    }
    await fixture.whenStable();
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLElement>('[data-testid="btn-transferir"]')!
      .click();
    await fixture.whenStable();
    http
      .expectOne(`${api}/contas?incluirArquivadas=false`)
      .flush(null, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(overlay.querySelector('[data-testid="erro-carga-transferencia"]')).not.toBeNull();
    expect(
      overlay.querySelector<HTMLButtonElement>('[data-testid="btn-salvar-transferencia"]')!
        .disabled,
    ).toBe(true);
    TestBed.inject(MatDialog).closeAll();
    http.verify();
  });
});
