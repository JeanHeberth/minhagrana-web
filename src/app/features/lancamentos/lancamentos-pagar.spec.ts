import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PaginaLancamentos } from './pagina-lancamentos';

const api =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';

const hoje = new Date();
const dois = (n: number) => String(n).padStart(2, '0');
const mesAtual = `${hoje.getFullYear()}-${dois(hoje.getMonth() + 1)}`;

const base = {
  tipo: 'DESPESA',
  valor: 100,
  data: `${mesAtual}-10`,
  conta: { id: 'c1', nome: 'Nubank' },
  categoria: { id: 'k1', nome: 'Mercado' },
};
const pendente = { ...base, id: 'l1', descricao: 'Aluguel', pago: false };
const pago = { ...base, id: 'l2', descricao: 'Mercado', pago: true };

const pagina = (content: unknown[], totais: Record<string, number>) => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: 1,
  totais,
});

describe('MG-145 / FE marcar lançamento como pago pela lista', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaLancamentos>>;

  const q = (id: string) => fixture.nativeElement.querySelector(`[data-testid="${id}"]`);
  const listagens = () => http.match((r) => r.method === 'GET' && r.url === `${api}/lancamentos`);
  const atualizar = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };

  async function montar() {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaLancamentos);
    fixture.detectChanges();
    http.expectOne(`${api}/contas?incluirArquivadas=false`).flush([]);
    http.expectOne((r) => r.url === `${api}/categorias`).flush([]);
    listagens()[0].flush(pagina([pendente, pago], { receitas: 0, despesas: 100, resultado: -100 }));
    await atualizar();
  }

  afterEach(() => http.verify());

  it('mostra a ação só no lançamento pendente', async () => {
    await montar();
    expect(q('btn-pagar-l1')).not.toBeNull();
    expect(q('btn-pagar-l1').getAttribute('aria-label')).toBe('Marcar Aluguel como pago');
    expect(q('btn-pagar-l2')).toBeNull();
  });

  it('chama PATCH sem data, recarrega a lista e atualiza os totais', async () => {
    await montar();
    expect(q('total-despesas').textContent).toContain('100,00');
    q('btn-pagar-l1').click();
    await atualizar();
    const req = http.expectOne({ method: 'PATCH', url: `${api}/lancamentos/l1/pagar` });
    expect(req.request.body).toEqual({});
    expect(q('btn-pagar-l1').disabled).toBe(true);
    req.flush({ ...pendente, pago: true });
    await atualizar();
    listagens()[0].flush(
      pagina([{ ...pendente, pago: true }, pago], { receitas: 0, despesas: 200, resultado: -200 }),
    );
    await atualizar();
    expect(q('btn-pagar-l1')).toBeNull();
    expect(q('lancamento-l1').textContent).not.toContain('Pendente');
    expect(q('total-despesas').textContent).toContain('200,00');
    expect(q('lancamento-atualizado').textContent).toContain('Aluguel');
  });

  it('em erro 404 mostra mensagem e mantém o item como estava', async () => {
    await montar();
    q('btn-pagar-l1').click();
    await atualizar();
    http
      .expectOne({ method: 'PATCH', url: `${api}/lancamentos/l1/pagar` })
      .flush({ title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
    await atualizar();
    expect(q('erro-acao-lancamento').textContent).toContain('não existe mais');
    expect(q('btn-pagar-l1').disabled).toBe(false);
    expect(q('lancamento-l1').textContent).toContain('Pendente');
    expect(listagens()).toHaveLength(0);
  });

  it('em erro de rede mostra mensagem e permite tentar de novo', async () => {
    await montar();
    q('btn-pagar-l1').click();
    await atualizar();
    http
      .expectOne({ method: 'PATCH', url: `${api}/lancamentos/l1/pagar` })
      .error(new ProgressEvent('error'));
    await atualizar();
    expect(q('erro-acao-lancamento').textContent).toContain('Não foi possível marcar');
    expect(q('lancamento-l1').textContent).toContain('Pendente');
    expect(q('btn-pagar-l1').disabled).toBe(false);
  });

  it('MG-159 a mensagem de erro de ação some ao trocar filtro, busca ou mês', async () => {
    const falhar = async () => {
      q('btn-pagar-l1').click();
      await atualizar();
      http
        .expectOne({ method: 'PATCH', url: `${api}/lancamentos/l1/pagar` })
        .flush({ title: 'Não encontrado' }, { status: 404, statusText: 'Not Found' });
      await atualizar();
      expect(q('erro-acao-lancamento')).not.toBeNull();
    };
    const recarregar = async () => {
      await atualizar();
      listagens()[0].flush(
        pagina([pendente, pago], { receitas: 0, despesas: 100, resultado: -100 }),
      );
      await atualizar();
    };
    await montar();
    const select = (id: string, valor: string) => {
      const el = q(id) as HTMLSelectElement;
      el.value = valor;
      el.dispatchEvent(new Event('change'));
    };
    for (const [id, valor] of [
      ['select-filtro-situacao', 'PENDENTE'],
      ['select-filtro-tipo', 'DESPESA'],
    ]) {
      await falhar();
      select(id, valor);
      await atualizar();
      expect(q('erro-acao-lancamento')).toBeNull();
      await recarregar();
    }
    await falhar();
    q('btn-mes-anterior').click();
    await atualizar();
    expect(q('erro-acao-lancamento')).toBeNull();
    listagens().forEach((r) => r.flush(pagina([], { receitas: 0, despesas: 0, resultado: 0 })));
  });
});
