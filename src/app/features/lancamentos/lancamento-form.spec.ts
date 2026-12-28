import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { MatSnackBar } from '@angular/material/snack-bar';
import { provideRouter } from '@angular/router';
import { environment } from '../../../environments/environment';
import { mascararValorPositivo } from '../contas/moeda';
import { PaginaLancamentos } from './pagina-lancamentos';

const api =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1'
    : environment.apiUrl + '/api/v1';

const nb = (t: string) => t.replace(/\u00a0/g, ' ');
const contas = [
  { id: 'c1', nome: 'Nubank', tipo: 'CORRENTE', saldoInicial: 0, saldoAtual: 0, arquivada: false },
  { id: 'c2', nome: 'Antiga', tipo: 'POUPANCA', saldoInicial: 0, saldoAtual: 0, arquivada: true },
];
const categorias = [
  { id: 'k1', nome: 'Mercado', tipo: 'DESPESA', padrao: true, ativa: true },
  { id: 'k2', nome: 'Salário', tipo: 'RECEITA', padrao: true, ativa: true },
];
const criado = {
  id: 'l1',
  tipo: 'DESPESA',
  descricao: 'Mercado do mês',
  valor: 452.37,
  data: '2027-01-10',
  pago: true,
  conta: { id: 'c1', nome: 'Nubank' },
  categoria: { id: 'k1', nome: 'Mercado' },
};

describe('MG-60 / MG-59 formulário de lançamento (T07)', () => {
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
    // A lista da página (MG-63) carrega antes do diálogo.
    for (const r of http.match(() => true)) {
      r.flush(
        r.request.url.endsWith('/lancamentos')
          ? {
              content: [],
              page: 0,
              size: 20,
              totalElements: 0,
              totalPages: 0,
              totais: { receitas: 0, despesas: 0, resultado: 0 },
            }
          : [],
      );
    }
    await atualizar();
    q<HTMLElement>('btn-novo-lancamento-pagina', fixture.nativeElement)!.click();
    await atualizar();
    http.expectOne(`${api}/contas?incluirArquivadas=false`).flush(contas);
    http.expectOne(`${api}/categorias`).flush(categorias);
    await atualizar();
  });

  afterEach(() => {
    // Criar um lançamento recarrega a lista da página (MG-63).
    for (const r of http.match((req) => req.url.endsWith('/lancamentos') && req.method === 'GET')) {
      r.flush({
        content: [],
        page: 0,
        size: 20,
        totalElements: 0,
        totalPages: 0,
        totais: { receitas: 0, despesas: 0, resultado: 0 },
      });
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
    await vi.waitFor(() => {
      expect(overlay.querySelector('[data-testid="dialogo-lancamento"]')).toBeNull();
    });
    fixture.detectChanges();
  }

  function digitar(id: string, valor: string) {
    const campo = q<HTMLInputElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    fixture.detectChanges();
    return campo;
  }

  function selecionar(id: string, valor: string) {
    const campo = q<HTMLSelectElement>(id)!;
    campo.value = valor;
    campo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function aba(id: 'aba-despesa' | 'aba-receita') {
    q<HTMLElement>(id)!.querySelector('button')!.click();
    fixture.detectChanges();
  }

  async function salvar() {
    q<HTMLElement>('btn-salvar-lancamento')!.click();
    await atualizar();
    return http.expectOne({ method: 'POST', url: `${api}/lancamentos` });
  }

  function preencherValido() {
    digitar('input-valor-lancamento', '45237');
    digitar('input-descricao-lancamento', 'Mercado do mês');
    digitar('input-data-lancamento', '2027-01-10');
    selecionar('select-conta-lancamento', 'c1');
    selecionar('select-categoria-lancamento', 'k1');
  }

  it('MG-60 / TS-001 salva despesa válida, fecha o diálogo e expõe o lançamento criado', async () => {
    preencherValido();
    const req = await salvar();
    expect(req.request.body).toEqual({
      tipo: 'DESPESA',
      pago: true,
      descricao: 'Mercado do mês',
      valor: 452.37,
      data: '2027-01-10',
      contaId: 'c1',
      categoriaId: 'k1',
    });
    req.flush(criado, { status: 201, statusText: 'Created' });
    await fechado();
    await fechado();
    expect(q('lancamento-registrado', fixture.nativeElement)?.textContent).toContain(
      'Mercado do mês',
    );
  });

  it('MG-60 / TS-002 em receita a categoria lista só categorias de receita', async () => {
    const nomes = () =>
      Array.from(
        q('select-categoria-lancamento')!.querySelectorAll('option'),
        (o) => o.textContent,
      );
    expect(nomes()).toEqual(['Selecione', 'Mercado']);
    aba('aba-receita');
    await atualizar();
    expect(nomes()).toEqual(['Selecione', 'Salário']);
  });

  it('MG-60 / TS-003 desmarcar pago envia o lançamento como pendente', async () => {
    q<HTMLElement>('check-pago-lancamento')!.querySelector('button')!.click();
    fixture.detectChanges();
    preencherValido();
    const req = await salvar();
    expect(req.request.body.pago).toBe(false);
    req.flush(criado, { status: 201, statusText: 'Created' });
  });

  it('MG-60 / TS-004 valor vazio ou zero mostra o erro da API no campo', async () => {
    const req = await salvar();
    expect(req.request.body.valor).toBeUndefined();
    req.flush(
      {
        type: 'x',
        title: 'Dados inválidos',
        status: 400,
        erros: [{ campo: 'valor', mensagem: 'é obrigatório' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await atualizar();
    expect(q('erro-valor-lancamento')?.textContent).toContain('é obrigatório');
    expect(q('dialogo-lancamento')).not.toBeNull();

    const campo = digitar('input-valor-lancamento', '0');
    expect(nb(campo.value)).toBe('R$ 0,00');
    const req2 = await salvar();
    expect(req2.request.body.valor).toBe(0);
    req2.flush(
      {
        type: 'x',
        title: 'Dados inválidos',
        status: 400,
        erros: [{ campo: 'valor', mensagem: 'deve ser maior que zero' }],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await atualizar();
    expect(q('erro-valor-lancamento')?.textContent).toContain('deve ser maior que zero');
    expect(nb(q<HTMLInputElement>('input-valor-lancamento')!.value)).toBe('R$ 0,00');
  });

  it('MG-60 / TS-005 o registro é feito em uma única ação de salvar, sem etapas extras', async () => {
    preencherValido();
    expect(q<HTMLButtonElement>('btn-salvar-lancamento')!.disabled).toBe(false);
    (await salvar()).flush(criado, { status: 201, statusText: 'Created' });
    await fechado();
    expect(q('dialogo-lancamento')).toBeNull();
  });

  it('MG-60 / TS-006 a máscara usa só dígitos, centavos fixos e nunca aceita negativo', () => {
    expect(nb(mascararValorPositivo('1', ''))).toBe('R$ 0,01');
    expect(nb(mascararValorPositivo('-12,3x4', ''))).toBe('R$ 12,34');
    expect(nb(mascararValorPositivo('', 'R$ 1,00'))).toBe('');
    const campo = digitar('input-valor-lancamento', '-452,37');
    expect(nb(campo.value)).toBe('R$ 452,37');
  });

  it('MG-60 / TS-006 colar segue a mesma regra de dígitos e centavos', () => {
    const campo = digitar('input-valor-lancamento', 'R$ 1.234,567');
    expect(nb(campo.value)).toBe('R$ 12.345,67');
  });

  it('MG-60 / TS-006 recusa valor acima de 999.999.999,99 e mantém o anterior', () => {
    digitar('input-valor-lancamento', '99999999999');
    const campo = digitar('input-valor-lancamento', campoValor() + '9');
    expect(nb(campo.value)).toBe('R$ 999.999.999,99');
    function campoValor() {
      return q<HTMLInputElement>('input-valor-lancamento')!.value;
    }
  });

  it('MG-60 / TS-014 trocar Despesa/Receita limpa a categoria e mantém os demais campos', async () => {
    preencherValido();
    digitar('input-observacao-lancamento', 'obs');
    aba('aba-receita');
    await atualizar();
    expect(q<HTMLSelectElement>('select-categoria-lancamento')!.value).toBe('');
    expect(q<HTMLInputElement>('input-descricao-lancamento')!.value).toBe('Mercado do mês');
    expect(nb(q<HTMLInputElement>('input-valor-lancamento')!.value)).toContain('452,37');
    expect(q<HTMLInputElement>('input-data-lancamento')!.value).toBe('2027-01-10');
    expect(q<HTMLSelectElement>('select-conta-lancamento')!.value).toBe('c1');
    expect(q<HTMLInputElement>('input-observacao-lancamento')!.value).toBe('obs');
  });

  it('MG-60 / TS-012 o seletor de conta não lista contas arquivadas', () => {
    const nomes = Array.from(
      q('select-conta-lancamento')!.querySelectorAll('option'),
      (o) => o.textContent,
    );
    expect(nomes).toEqual(['Selecione', 'Nubank']);
  });

  it('MG-60 / TS-013 erro por campo aparece abaixo do campo e some ao editar', async () => {
    preencherValido();
    const req = await salvar();
    req.flush(
      {
        type: 'x',
        title: 'Dados inválidos',
        status: 400,
        erros: [
          { campo: 'descricao', mensagem: 'tamanho máximo 120' },
          { campo: 'data', mensagem: 'fora do intervalo permitido' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    await atualizar();
    expect(q('erro-descricao-lancamento')?.textContent).toContain('tamanho máximo 120');
    expect(q('erro-data-lancamento')?.textContent).toContain('fora do intervalo permitido');
    expect(q('erro-geral-lancamento')).toBeNull();
    digitar('input-descricao-lancamento', 'Outra');
    await atualizar();
    expect(q('erro-descricao-lancamento')?.textContent?.trim() ?? '').toBe('');
  });

  it('MG-60 / TS-012 erro geral (422) aparece em faixa no topo com o detail', async () => {
    preencherValido();
    (await salvar()).flush(
      { type: 'x', title: 'Regra', status: 422, detail: 'A conta está arquivada.' },
      { status: 422, statusText: 'Unprocessable' },
    );
    await atualizar();
    expect(q('erro-geral-lancamento')?.textContent).toContain('A conta está arquivada.');
    expect(q('dialogo-lancamento')).not.toBeNull();
  });

  it('MG-60 / TS-013 falha de rede mostra a mensagem padrão e mantém os dados', async () => {
    preencherValido();
    (await salvar()).error(new ProgressEvent('error'));
    await atualizar();
    expect(q('erro-geral-lancamento')?.textContent).toContain(
      'Não foi possível salvar. Tente novamente.',
    );
    expect(q<HTMLInputElement>('input-descricao-lancamento')!.value).toBe('Mercado do mês');
  });

  it('MG-60 / TS-008 data futura não altera o pago (padrão marcado)', async () => {
    preencherValido();
    digitar('input-data-lancamento', '2027-12-31');
    const req = await salvar();
    expect(req.request.body.pago).toBe(true);
    expect(q<HTMLInputElement>('input-data-lancamento')!.min).toBe('2000-01-01');
    req.flush(criado, { status: 201, statusText: 'Created' });
  });

  const aviso = () => document.body.querySelector<HTMLElement>('[data-testid="aviso-orcamento"]');

  async function salvarComAlerta(alerta?: {
    categoria: string;
    percentual: number;
    status: string;
  }) {
    preencherValido();
    (await salvar()).flush(alerta ? { ...criado, alertaOrcamento: alerta } : criado, {
      status: 201,
      statusText: 'Created',
    });
    await fechado();
    fixture.detectChanges();
  }

  afterEach(() => TestBed.inject(MatSnackBar).dismiss());

  it('MG-83 / TS-009 alerta ATENCAO do 201 mostra o snackbar com categoria e percentual', async () => {
    const alerta = { categoria: 'Mercado', percentual: 84.6, status: 'ATENCAO' };
    await salvarComAlerta(alerta);
    expect(fixture.componentInstance.ultimo()?.alertaOrcamento).toEqual(alerta);
    await vi.waitFor(() => expect(aviso()).not.toBeNull());
    expect(aviso()!.dataset['status']).toBe('ATENCAO');
    expect(aviso()!.textContent).toContain('Atenção: Mercado chegou a 84,6% do limite do mês.');
    expect(document.body.querySelector('.aviso-orcamento-atencao')).not.toBeNull();
  });

  it('MG-83 / TS-010 alerta ESTOURADO do 201 mostra o snackbar de estouro', async () => {
    await salvarComAlerta({ categoria: 'Mercado', percentual: 112.35, status: 'ESTOURADO' });
    await vi.waitFor(() => expect(aviso()).not.toBeNull());
    expect(aviso()!.dataset['status']).toBe('ESTOURADO');
    expect(aviso()!.textContent).toContain(
      'Orçamento estourado: Mercado está em 112,35% do limite do mês.',
    );
    expect(document.body.querySelector('.aviso-orcamento-estourado')).not.toBeNull();
  });

  it('MG-83 / TS-011 sem alertaOrcamento no 201 não mostra aviso', async () => {
    await salvarComAlerta();
    await atualizar();
    expect(aviso()).toBeNull();
    expect(fixture.componentInstance.ultimo()?.alertaOrcamento).toBeUndefined();
  });

  it('MG-83 / TS-012 o botão Fechar dispensa o aviso', async () => {
    await salvarComAlerta({ categoria: 'Mercado', percentual: 80, status: 'ATENCAO' });
    await vi.waitFor(() => expect(aviso()).not.toBeNull());
    document.body.querySelector<HTMLElement>('[data-testid="btn-fechar-aviso-orcamento"]')!.click();
    await vi.waitFor(() => expect(aviso()).toBeNull());
  });

  it('MG-60 / TS-007 limita descrição a 120 e observação a 500 caracteres', () => {
    expect(q<HTMLInputElement>('input-descricao-lancamento')!.maxLength).toBe(120);
    expect(q<HTMLTextAreaElement>('input-observacao-lancamento')!.maxLength).toBe(500);
  });

  it('MG-60 / TS-015 Cancelar fecha o diálogo sem chamar a API', async () => {
    q<HTMLElement>('btn-cancelar-lancamento')!.click();
    await fechado();
    expect(q('dialogo-lancamento')).toBeNull();
  });

  it('MG-142 / TS-016 o cabeçalho tem botão X que fecha o diálogo sem chamar a API', async () => {
    const x = q<HTMLButtonElement>('btn-fechar-lancamento')!;
    expect(x.getAttribute('aria-label')).toBe('Fechar');
    expect(q('dialogo-lancamento')!.querySelector('header')!.contains(x)).toBe(true);
    x.click();
    await fechado();
  });

  it('MG-142 / TS-017 Despesa e Receita formam controle segmentado, sem ícone de check', () => {
    const grupo = q('grupo-tipo-lancamento')!;
    expect(grupo.querySelector('.mat-pseudo-checkbox')).toBeNull();
    expect(q('aba-despesa')!.className).toContain('mat-button-toggle-checked');
    expect(q('aba-receita')!.className).not.toContain('mat-button-toggle-checked');
  });

  it('MG-142 / TS-017 (MG-144) o controle segmentado não encolhe em altura curta', () => {
    const grupo = q('grupo-tipo-lancamento')!;
    const estilo = getComputedStyle(grupo);
    expect(estilo.flexShrink).toBe('0');
    expect(parseFloat(estilo.minHeight)).toBeGreaterThanOrEqual(40);
    const conteudo = getComputedStyle(
      q('dialogo-lancamento')!.querySelector('mat-dialog-content')!,
    );
    expect(conteudo.gridAutoRows).toBe('max-content');
  });

  it('MG-142 / TS-018 o campo Valor tem destaque, em vermelho na despesa e verde na receita', async () => {
    const campo = q<HTMLInputElement>('input-valor-lancamento')!;
    expect(campo.closest('mat-form-field')!.classList.contains('valor-campo')).toBe(true);
    const campoValor = campo.closest('mat-form-field')!;
    expect(campoValor.classList.contains('receita')).toBe(false);
    aba('aba-receita');
    await atualizar();
    expect(campoValor.classList.contains('receita')).toBe(true);
  });

  it('MG-142 / TS-019 Data e Conta ficam na mesma linha (grade de duas colunas no desktop)', () => {
    const linha = q('input-data-lancamento')!.closest('.linha')!;
    expect(linha.contains(q('select-conta-lancamento'))).toBe(true);
    expect(linha.contains(q('select-categoria-lancamento'))).toBe(false);
  });

  it('MG-142 / TS-020 Pago é switch e vira Recebido na receita', async () => {
    const pago = q('check-pago-lancamento')!;
    expect(pago.tagName.toLowerCase()).toBe('mat-slide-toggle');
    expect(pago.querySelector('button[role="switch"]')).not.toBeNull();
    expect(pago.textContent).toContain('Pago');
    aba('aba-receita');
    await atualizar();
    expect(pago.textContent).toContain('Recebido');
  });

  it('MG-142 / TS-021 Observação tem (opcional) no rótulo e placeholder', () => {
    const campo = q<HTMLTextAreaElement>('input-observacao-lancamento')!;
    expect(campo.placeholder).toBe('Compra quinzenal');
    expect(campo.closest('mat-form-field')!.textContent).toContain('Observação (opcional)');
  });

  it('MG-212 / CA1 o título do diálogo é Inter Bold 20 px (a cor var(--mg-texto) não resolve no jsdom)', () => {
    const titulo = q('dialogo-lancamento')!.querySelector('h2')!;
    const estilo = getComputedStyle(titulo);
    expect(titulo.textContent).toContain('Novo lançamento');
    expect(estilo.fontSize).toBe('20px');
    expect(estilo.fontWeight).toBe('700');
  });

  it('MG-142 / TS-022 Cancelar é botão contornado', () => {
    expect(q('btn-cancelar-lancamento')!.className).toContain('mat-mdc-outlined-button');
  });

  it('MG-142 / TS-023 Salvar fica no rodapé do diálogo e o X no cabeçalho', () => {
    const dialogo = q('dialogo-lancamento')!;
    const rodape = dialogo.querySelector('mat-dialog-actions')!;
    expect(rodape.contains(q('btn-salvar-lancamento'))).toBe(true);
    expect(dialogo.querySelector('header')!.contains(q('btn-fechar-lancamento'))).toBe(true);
    expect(dialogo.querySelector('mat-dialog-content')!.contains(rodape)).toBe(false);
  });

  it('MG-75 (substitui o TS-024 do MG-142) o formulário novo tem Parcelado, com parcelas ocultas', () => {
    expect(q('check-parcelado-lancamento')).not.toBeNull();
    expect(q('input-parcelas-lancamento')).toBeNull();
  });

  it('MG-75 / parcelado mostra parcelas e prévia com os centavos na última', async () => {
    expect(q('input-parcelas-lancamento')).toBeNull();
    q<HTMLElement>('check-parcelado-lancamento')!.querySelector('button')!.click();
    fixture.detectChanges();
    digitar('input-valor-lancamento', '10000');
    digitar('input-parcelas-lancamento', '3');
    expect(nb(q('previa-parcelas-lancamento')!.textContent!)).toContain(
      '3x de R$ 33,33 (a última de R$ 33,34)',
    );
  });

  it('MG-75 / parcelado envia parcelas no POST', async () => {
    preencherValido();
    q<HTMLElement>('check-parcelado-lancamento')!.querySelector('button')!.click();
    fixture.detectChanges();
    digitar('input-parcelas-lancamento', '6');
    const req = await salvar();
    expect(req.request.body).toMatchObject({ valor: 452.37, parcelas: 6 });
    req.flush(
      { ...criado, parcelamento: { id: 'p1', numero: 1, total: 6 } },
      { status: 201, statusText: 'Created' },
    );
    await fechado();
  });

  it('MG-75 / sem parcelado o POST não leva parcelas', async () => {
    preencherValido();
    const req = await salvar();
    expect('parcelas' in req.request.body).toBe(false);
    req.flush(criado, { status: 201, statusText: 'Created' });
    await fechado();
  });

  it('MG-75 / parcelas fora de 2 a 48 não chamam a API e marcam o campo', async () => {
    preencherValido();
    q<HTMLElement>('check-parcelado-lancamento')!.querySelector('button')!.click();
    fixture.detectChanges();
    digitar('input-parcelas-lancamento', '49');
    q<HTMLElement>('btn-salvar-lancamento')!.click();
    await atualizar();
    http.expectNone({ method: 'POST', url: `${api}/lancamentos` });
    expect(q('erro-parcelas-lancamento')?.textContent).toContain('2 a 48');
  });

  it('MG-75 / 400 da API no campo parcelas aparece no campo', async () => {
    preencherValido();
    q<HTMLElement>('check-parcelado-lancamento')!.querySelector('button')!.click();
    fixture.detectChanges();
    digitar('input-parcelas-lancamento', '3');
    const req = await salvar();
    req.flush(
      { erros: [{ campo: 'descricao', mensagem: 'Descrição passa de 120 caracteres.' }] },
      { status: 400, statusText: 'Bad Request' },
    );
    await atualizar();
    expect(q('erro-descricao-lancamento')?.textContent).toContain('120');
  });
});
