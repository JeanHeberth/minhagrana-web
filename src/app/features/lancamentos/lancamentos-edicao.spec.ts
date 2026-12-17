import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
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

const contas = [
  { id: 'c1', nome: 'Nubank', tipo: 'CORRENTE', saldoInicial: 0, saldoAtual: 0, arquivada: false },
  {
    id: 'c2',
    nome: 'Carteira',
    tipo: 'DINHEIRO',
    saldoInicial: 0,
    saldoAtual: 0,
    arquivada: false,
  },
];
const categorias = [
  { id: 'k1', nome: 'Mercado', tipo: 'DESPESA', padrao: true, ativa: true },
  { id: 'k3', nome: 'Lazer', tipo: 'DESPESA', padrao: true, ativa: true },
];
const mercado = {
  id: 'l1',
  tipo: 'DESPESA',
  descricao: 'Mercado do mês',
  valor: 452.37,
  data: `${mesAtual}-10`,
  pago: true,
  observacao: 'Compra quinzenal',
  conta: { id: 'c1', nome: 'Nubank' },
  categoria: { id: 'k1', nome: 'Mercado' },
};
const envio = {
  ...mercado,
  id: 'l2',
  descricao: 'Transferência para Carteira',
  transferenciaId: 't1',
  categoria: null,
};
const parcela = {
  ...mercado,
  id: 'l3',
  descricao: 'Sofá',
  parcelamento: { id: 'p1', numero: 2, total: 6 },
};
const totais = { receitas: 0, despesas: 452.37, resultado: -452.37 };

const pagina = (content: unknown[], extra: Record<string, unknown> = {}) => ({
  content,
  page: 0,
  size: 20,
  totalElements: content.length,
  totalPages: content.length ? 1 : 0,
  totais,
  ...extra,
});

describe('MG-67 / FE-10 editar e excluir lançamento a partir da lista', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaLancamentos>>;
  let overlay: HTMLElement;

  const q = <T extends HTMLElement>(id: string, raiz: ParentNode = fixture.nativeElement) =>
    raiz.querySelector<T>(`[data-testid="${id}"]`);
  const qd = <T extends HTMLElement>(id: string) => q<T>(id, overlay);

  async function atualizar() {
    await fixture.whenStable();
    fixture.detectChanges();
  }

  /** O diálogo fecha com animação: a ação só segue depois do afterClosed. */
  const requisicao = (method: string, url: string) =>
    vi.waitFor(() => http.expectOne({ method, url }));
  const fechado = (id: string) =>
    vi.waitFor(() => expect(overlay.querySelector(`[data-testid="${id}"]`)).toBeNull());

  const listagens = () => http.match((r) => r.method === 'GET' && r.url === `${api}/lancamentos`);

  async function montar(itens: unknown[] = [mercado, envio, parcela]) {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture = TestBed.createComponent(PaginaLancamentos);
    fixture.detectChanges();
    http.expectOne(`${api}/contas?incluirArquivadas=false`).flush(contas);
    http.expectOne((r) => r.url === `${api}/categorias`).flush(categorias);
    listagens()[0].flush(pagina(itens));
    await atualizar();
  }

  async function abrirEdicao(id = 'l1') {
    q<HTMLElement>(`btn-editar-${id}`)!.click();
    await atualizar();
    http.expectOne(`${api}/contas?incluirArquivadas=false`).flush(contas);
    http.expectOne((r) => r.url === `${api}/categorias`).flush(categorias);
    await atualizar();
  }

  afterEach(() => {
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  it('editar abre o formulário preenchido com o lançamento da linha', async () => {
    await montar();
    await abrirEdicao();

    expect(qd('dialogo-lancamento')?.textContent).toContain('Editar lançamento');
    expect(qd<HTMLInputElement>('input-valor-lancamento')!.value.replace(/\u00a0/g, ' ')).toBe(
      'R$ 452,37',
    );
    expect(qd<HTMLInputElement>('input-descricao-lancamento')!.value).toBe('Mercado do mês');
    expect(qd<HTMLInputElement>('input-data-lancamento')!.value).toBe(`${mesAtual}-10`);
    expect(qd<HTMLSelectElement>('select-conta-lancamento')!.value).toBe('c1');
    expect(qd<HTMLSelectElement>('select-categoria-lancamento')!.value).toBe('k1');
    expect(qd<HTMLTextAreaElement>('input-observacao-lancamento')!.value).toBe('Compra quinzenal');
    // O tipo não muda na edição.
    expect(qd('aba-despesa')?.querySelector('button')?.disabled).toBe(true);
    expect(qd('aba-receita')?.querySelector('button')?.disabled).toBe(true);
  });

  it('salvar envia o PUT sem o tipo e atualiza a lista', async () => {
    await montar();
    await abrirEdicao();

    const descricao = qd<HTMLInputElement>('input-descricao-lancamento')!;
    descricao.value = 'Mercado corrigido';
    descricao.dispatchEvent(new Event('input'));
    const conta = qd<HTMLSelectElement>('select-conta-lancamento')!;
    conta.value = 'c2';
    conta.dispatchEvent(new Event('change'));
    const obs = qd<HTMLTextAreaElement>('input-observacao-lancamento')!;
    obs.value = '';
    obs.dispatchEvent(new Event('input'));
    qd<HTMLButtonElement>('btn-salvar-lancamento')!.click();
    await atualizar();

    const put = http.expectOne({ method: 'PUT', url: `${api}/lancamentos/l1` });
    expect(put.request.body).toEqual({
      descricao: 'Mercado corrigido',
      valor: 452.37,
      data: `${mesAtual}-10`,
      contaId: 'c2',
      categoriaId: 'k1',
      pago: true,
      observacao: null,
    });
    put.flush({
      ...mercado,
      descricao: 'Mercado corrigido',
      conta: { id: 'c2', nome: 'Carteira' },
    });
    await vi.waitFor(() => {
      fixture.detectChanges();
      expect(q('lancamento-atualizado')?.textContent).toContain('Mercado corrigido');
    });
    expect(qd('dialogo-lancamento')).toBeNull();
    listagens()[0].flush(pagina([{ ...mercado, descricao: 'Mercado corrigido' }, envio, parcela]));
    await atualizar();
    expect(q('lancamento-l1')?.textContent).toContain('Mercado corrigido');
  });

  it('MG-83 / TS-013 PUT com alertaOrcamento mostra o snackbar do orçamento', async () => {
    await montar();
    await abrirEdicao();
    qd<HTMLButtonElement>('btn-salvar-lancamento')!.click();
    await atualizar();
    http.expectOne({ method: 'PUT', url: `${api}/lancamentos/l1` }).flush({
      ...mercado,
      alertaOrcamento: { categoria: 'Mercado', percentual: 100, status: 'ESTOURADO' },
    });
    await vi.waitFor(() => {
      const aviso = document.body.querySelector('[data-testid="aviso-orcamento"]');
      expect(aviso?.textContent).toContain('Orçamento estourado: Mercado está em 100% do limite');
    });
    TestBed.inject(MatSnackBar).dismiss();
    listagens()[0].flush(pagina([mercado, envio, parcela]));
    await atualizar();
  });

  it('erro de validação da API aparece no campo e o diálogo continua aberto', async () => {
    await montar();
    await abrirEdicao();

    qd<HTMLButtonElement>('btn-salvar-lancamento')!.click();
    await atualizar();
    http
      .expectOne({ method: 'PUT', url: `${api}/lancamentos/l1` })
      .flush(
        { erros: [{ campo: 'descricao', mensagem: 'Descrição obrigatória' }] },
        { status: 400, statusText: 'Bad Request' },
      );
    await atualizar();

    expect(qd('erro-descricao-lancamento')?.textContent).toContain('Descrição obrigatória');
    expect(qd('dialogo-lancamento')).not.toBeNull();
  });

  it('lado de transferência não tem editar, só excluir', async () => {
    await montar();
    expect(q('btn-editar-l2')).toBeNull();
    expect(q('btn-excluir-l2')).not.toBeNull();
    expect(q('btn-editar-l1')).not.toBeNull();
    expect(qd('check-parcelado-lancamento')).toBeNull();
  });

  it('excluir pede confirmação e cancelar não chama a API', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l1')!.click();
    await atualizar();

    expect(qd('dialogo-excluir-lancamento')?.textContent).toContain('Mercado do mês');
    qd<HTMLElement>('btn-cancelar-exclusao-lancamento')!.click();
    await atualizar();

    await fechado('dialogo-excluir-lancamento');
    http.expectNone({ method: 'DELETE', url: `${api}/lancamentos/l1` });
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('confirmar exclui (204), recarrega a lista e avisa', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l1')!.click();
    await atualizar();
    qd<HTMLElement>('btn-confirmar-exclusao-lancamento')!.click();
    await atualizar();

    (await requisicao('DELETE', `${api}/lancamentos/l1`)).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await atualizar();
    listagens()[0].flush(pagina([envio, parcela]));
    await atualizar();

    expect(q('lancamento-atualizado')?.textContent).toContain('excluído');
    expect(q('lancamento-l1')).toBeNull();
  });

  it('a confirmação avisa que excluir um lado da transferência exclui o par', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l2')!.click();
    await atualizar();
    expect(qd('aviso-exclusao-transferencia')?.textContent).toContain('outro lado');
  });

  it('a confirmação de uma parcela cita só a parcela escolhida', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l3')!.click();
    await atualizar();
    expect(qd('aviso-exclusao-parcela')?.textContent).toContain('2/6');
  });

  it('lançamento inexistente (404) avisa e recarrega a lista', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l1')!.click();
    await atualizar();
    qd<HTMLElement>('btn-confirmar-exclusao-lancamento')!.click();
    await atualizar();
    (await requisicao('DELETE', `${api}/lancamentos/l1`)).flush(
      {},
      { status: 404, statusText: 'Not Found' },
    );
    await atualizar();

    expect(q('erro-acao-lancamento')?.textContent).toContain('não existe mais');
    listagens()[0].flush(pagina([envio, parcela]));
    await atualizar();
    expect(q('lancamento-l1')).toBeNull();
  });

  it('falha ao excluir mostra erro e mantém a lista', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l1')!.click();
    await atualizar();
    qd<HTMLElement>('btn-confirmar-exclusao-lancamento')!.click();
    await atualizar();
    (await requisicao('DELETE', `${api}/lancamentos/l1`)).flush(
      {},
      { status: 500, statusText: 'Server Error' },
    );
    await atualizar();

    expect(q('erro-acao-lancamento')?.textContent).toContain('Não foi possível excluir');
    expect(q('lancamento-l1')).not.toBeNull();
  });

  it('MG-75 / parcela pergunta o escopo e o padrão é só esta', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l3')!.click();
    await atualizar();
    expect(qd('grupo-escopo-exclusao')).not.toBeNull();
    qd<HTMLElement>('btn-confirmar-exclusao-lancamento')!.click();
    await atualizar();
    (await requisicao('DELETE', `${api}/lancamentos/l3?escopo=ESTA`)).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await atualizar();
    listagens()[0].flush(pagina([mercado, envio]));
    await atualizar();
    expect(q('lancamento-atualizado')?.textContent).toContain('excluído');
  });

  it.each([
    ['radio-escopo-futuras', 'FUTURAS'],
    ['radio-escopo-todas', 'TODAS'],
  ])('MG-75 / escolher %s envia escopo=%s', async (radio, escopo) => {
    await montar();
    q<HTMLElement>('btn-excluir-l3')!.click();
    await atualizar();
    qd<HTMLElement>(radio)!.querySelector('input')!.click();
    await atualizar();
    qd<HTMLElement>('btn-confirmar-exclusao-lancamento')!.click();
    await atualizar();
    (await requisicao('DELETE', `${api}/lancamentos/l3?escopo=${escopo}`)).flush(null, {
      status: 204,
      statusText: 'No Content',
    });
    await atualizar();
    listagens()[0].flush(pagina([mercado, envio]));
    await atualizar();
    expect(q('lancamento-atualizado')?.textContent).toContain('Parcelas');
  });

  it('MG-75 / lançamento comum não mostra escopo e não envia o parâmetro', async () => {
    await montar();
    q<HTMLElement>('btn-excluir-l1')!.click();
    await atualizar();
    expect(qd('grupo-escopo-exclusao')).toBeNull();
  });
});
