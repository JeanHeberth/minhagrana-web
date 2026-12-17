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

  it('desenha a rosca com uma fatia por categoria e a legenda com valor e percentual', async () => {
    await montar();
    contas();
    await responder(dash(mesAtual), completo);
    expect(q('grafico-rosca')).not.toBeNull();
    expect(q('fatia-k1')).not.toBeNull();
    expect(q('fatia-k2')?.getAttribute('stroke-dashoffset')).toBe('-53.06');
    expect(texto('legenda-k1')).toContain('Mercado');
    expect(texto('legenda-k1')).toContain('500,00');
    expect(texto('legenda-k1')).toContain('78,06%');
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
    expect(texto('alerta-k1')).toContain('Atenção');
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
      getComputedStyle(q(id)!.querySelector(parte)!).getPropertyValue('--cor-atencao');
    expect(cor('alerta-k1', '.barra')).toBe('#d98a00');
    expect(q('alerta-k1')?.querySelector('.barra')?.classList.contains('atencao')).toBe(true);
    expect(q('alerta-k2')?.querySelector('.barra')?.classList.contains('estourado')).toBe(true);
    expect(q('alerta-k2')?.querySelector('[data-testid="alerta-status"]')?.textContent).toContain(
      'Estourado',
    );
    expect(texto('alerta-k2')).toContain('125%');
    expect(q('alerta-k2')?.querySelector('.barra')?.getAttribute('aria-valuenow')).toBe('100');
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
});
