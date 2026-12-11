import { BreakpointObserver } from '@angular/cdk/layout';
import { OverlayContainer } from '@angular/cdk/overlay';
import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  TestRequest,
} from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { of } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PaginaCategorias } from './pagina-categorias';

const base =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1/categorias'
    : environment.apiUrl + '/api/v1/categorias';

const mercado = { id: 'c1', nome: 'Mercado', tipo: 'DESPESA', padrao: true, ativa: true };
const pets = {
  id: 'c2',
  nome: 'Pets',
  tipo: 'DESPESA',
  icone: 'pets',
  cor: '#2E7D32',
  padrao: false,
  ativa: true,
};
const salario = { id: 'c3', nome: 'Salário', tipo: 'RECEITA', padrao: true, ativa: true };

describe('MG-55 / T10 Categorias', () => {
  let http: HttpTestingController;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaCategorias>>;
  let el: HTMLElement;
  let overlay: HTMLElement;

  function montar(celular = false) {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: BreakpointObserver,
          useValue: { observe: () => of({ matches: celular, breakpoints: {} }) },
        },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PaginaCategorias);
    el = fixture.nativeElement;
    overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.detectChanges();
  }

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

  const listar = () => http.expectOne({ method: 'GET', url: base });

  async function carregar(categorias: unknown[] = [mercado, pets, salario]) {
    listar().flush(categorias);
    await atualizar();
  }

  function clicar(id: string, raiz: ParentNode = el) {
    const botao = q<HTMLElement>(id, raiz);
    if (!botao) throw new Error(`Ausente: ${id}`);
    botao.click();
    fixture.detectChanges();
  }

  function digitar(id: string, valor: string) {
    const campo = q<HTMLInputElement>(id);
    if (!campo) throw new Error(`Ausente: ${id}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  async function esperarRequisicao(url: string, method: string) {
    let req!: TestRequest;
    await vi.waitFor(() => {
      req = http.expectOne({ url, method });
    });
    return req;
  }

  async function salvar() {
    clicar('btn-salvar-categoria');
    await atualizar();
  }

  const problema = (status: number, detail = '') => ({ status, statusText: detail });

  async function confirmarExclusao(id: string) {
    clicar(`btn-excluir-categoria-${id}`);
    await atualizar();
    clicar('btn-confirmar-exclusao-categoria', overlay);
    await atualizar();
    return esperarRequisicao(`${base}/${id}`, 'DELETE');
  }

  it('mostra carregando, as abas com contagem, o selo Padrão e ações só nas personalizadas', async () => {
    montar();
    expect(q('categorias-carregando')).not.toBeNull();
    await carregar();

    expect(q('aba-despesas')?.textContent).toContain('Despesas (2)');
    expect(q('aba-receitas')?.textContent).toContain('Receitas (1)');
    expect(q('categoria-c1')?.textContent).toContain('Padrão');
    expect(q('btn-editar-categoria-c1')).toBeNull();
    expect(q('btn-desativar-categoria-c1')).toBeNull();
    expect(q('btn-excluir-categoria-c1')).toBeNull();
    expect(q('categoria-c2')?.textContent).not.toContain('Padrão');
    expect(q('categoria-c2')?.textContent).toContain('pets');
    expect(q('btn-editar-categoria-c2')?.getAttribute('aria-label')).toBe('Editar Pets');
    expect(q('categoria-c3')).toBeNull();

    clicar('aba-receitas');
    await atualizar();
    expect(q('categoria-c3')).not.toBeNull();
    expect(q('categoria-c2')).toBeNull();
  });

  it('mostra o erro e permite tentar de novo', async () => {
    montar();
    listar().flush(null, problema(500));
    await atualizar();
    expect(q('erro-categorias')).not.toBeNull();

    clicar('btn-tentar-novamente');
    await carregar([]);
    expect(q('categorias-vazio')).not.toBeNull();
  });

  it('valida o formulário antes de enviar', async () => {
    montar();
    await carregar();
    clicar('btn-nova-categoria');
    digitar('input-nome-categoria', '   ');
    await salvar();

    http.expectNone({ method: 'POST', url: base });
    expect(q('erro-nome-categoria')).not.toBeNull();
  });

  it('cria no tipo da aba, sem enviar ícone vazio, e recarrega', async () => {
    montar();
    await carregar();
    clicar('aba-receitas');
    await atualizar();
    clicar('btn-nova-categoria');
    digitar('input-nome-categoria', '  Bônus ');
    await salvar();

    const req = http.expectOne({ method: 'POST', url: base });
    expect(req.request.body).toEqual({ nome: 'Bônus', tipo: 'RECEITA', cor: '#12805c' });
    req.flush({});
    await atualizar();
    await carregar();
    expect(q('form-categoria')).toBeNull();
  });

  const seletorIcone = () => q<HTMLSelectElement>('select-icone-categoria')!;
  const nomes = () => [...seletorIcone().options].map((opcao) => opcao.value);

  function escolherIcone(valor: string) {
    seletorIcone().value = valor;
    seletorIcone().dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  const aprovados = [
    'shopping_cart',
    'pets',
    'restaurant',
    'home',
    'directions_car',
    'fitness_center',
    'school',
    'medical_services',
    'sports_esports',
    'checkroom',
    'receipt_long',
    'payments',
    'work',
    'savings',
    'redeem',
    'trending_up',
  ];

  it('oferece só os ícones aprovados e envia o escolhido', async () => {
    montar();
    await carregar();
    clicar('btn-nova-categoria');
    expect(nomes()).toEqual(['', ...aprovados]);
    expect(seletorIcone().options[0].textContent).toContain('Sem ícone');

    escolherIcone('school');
    digitar('input-nome-categoria', 'Escola');
    await salvar();

    const req = http.expectOne({ method: 'POST', url: base });
    expect(req.request.body.icone).toBe('school');
    req.flush({});
    await atualizar();
    await carregar();
  });

  it('preserva o ícone fora da lista na edição e permite remover com Sem ícone', async () => {
    const antiga = { ...pets, icone: 'rocket_launch' };
    montar();
    await carregar([antiga]);
    clicar('btn-editar-categoria-c2');
    await salvar();
    const mantida = http.expectOne({ method: 'PUT', url: `${base}/c2` });
    expect(mantida.request.body.icone).toBe('rocket_launch');
    mantida.flush({});
    await atualizar();
    await carregar([antiga]);

    clicar('btn-editar-categoria-c2');
    expect(nomes()).toEqual(['', 'rocket_launch', ...aprovados]);
    escolherIcone('');
    await salvar();
    const removida = http.expectOne({ method: 'PUT', url: `${base}/c2` });
    expect(removida.request.body).not.toHaveProperty('icone');
    removida.flush({});
    await atualizar();
    await carregar();
  });

  it('mostra o nome repetido (409) no campo', async () => {
    montar();
    await carregar();
    clicar('btn-nova-categoria');
    digitar('input-nome-categoria', 'Mercado');
    await salvar();
    http.expectOne({ method: 'POST', url: base }).flush(null, problema(409));
    await atualizar();

    expect(q('erro-nome-categoria')?.textContent).toContain('Já existe uma categoria');
  });

  function escolherTipo(valor: string) {
    const tipo = q<HTMLSelectElement>('select-tipo-categoria')!;
    tipo.value = valor;
    tipo.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  it.each([
    { acao: 'criação', botao: 'btn-nova-categoria', method: 'POST', url: base },
    { acao: 'edição', botao: 'btn-editar-categoria-c2', method: 'PUT', url: `${base}/c2` },
  ])(
    'limpa o nome repetido ao trocar o tipo e reenvia na $acao',
    async ({ botao, method, url }) => {
      montar();
      await carregar();
      clicar(botao);
      digitar('input-nome-categoria', 'Mercado');
      await salvar();
      http.expectOne({ method, url }).flush(null, problema(409));
      await atualizar();
      expect(q('erro-nome-categoria')).not.toBeNull();

      escolherTipo('RECEITA');
      await atualizar();
      expect(q('erro-nome-categoria')).toBeNull();
      await salvar();

      const req = http.expectOne({ method, url });
      expect(req.request.body).toMatchObject({ nome: 'Mercado', tipo: 'RECEITA' });
      req.flush({});
      await atualizar();
      await carregar();
      expect(q('form-categoria')).toBeNull();
    },
  );

  it('edita a personalizada e mostra o motivo da API no 409 com troca de tipo', async () => {
    montar();
    await carregar();
    clicar('btn-editar-categoria-c2');
    expect(seletorIcone().value).toBe('pets');
    const tipo = q<HTMLSelectElement>('select-tipo-categoria')!;
    tipo.value = 'RECEITA';
    tipo.dispatchEvent(new Event('change'));
    await salvar();

    const req = http.expectOne({ method: 'PUT', url: `${base}/c2` });
    expect(req.request.body).toEqual({
      nome: 'Pets',
      tipo: 'RECEITA',
      icone: 'pets',
      cor: '#2e7d32',
    });
    const detail = 'A categoria tem lançamentos e não pode mudar de tipo.';
    req.flush({ detail }, problema(409));
    await atualizar();
    expect(q('erro-form-categoria')?.textContent).toContain(detail);
  });

  it('desativa sem confirmação e recarrega', async () => {
    montar();
    await carregar();
    clicar('btn-desativar-categoria-c2');
    http.expectOne({ method: 'PATCH', url: `${base}/c2/desativar` }).flush(null);
    await carregar([mercado, salario]);

    expect(q('categoria-c2')).toBeNull();
  });

  it('exclui só depois de confirmar', async () => {
    montar();
    await carregar();
    (await confirmarExclusao('c2')).flush(null);
    await carregar([mercado, salario]);

    expect(q('categoria-c2')).toBeNull();
  });

  it('oferece desativar quando a exclusão responde 409', async () => {
    montar();
    await carregar();
    (await confirmarExclusao('c2')).flush(null, problema(409));
    await atualizar();
    expect(q('aviso-conflito-exclusao')?.textContent).toContain('Pets');

    clicar('btn-desativar-no-conflito');
    http.expectOne({ method: 'PATCH', url: `${base}/c2/desativar` }).flush(null);
    await carregar();
    expect(q('aviso-conflito-exclusao')).toBeNull();
  });

  it('mostra a falha de uma ação', async () => {
    montar();
    await carregar();
    clicar('btn-desativar-categoria-c2');
    http.expectOne(`${base}/c2/desativar`).flush(null, problema(500));
    await atualizar();

    expect(q('erro-acao-categoria')).not.toBeNull();
  });

  it('no celular reúne as ações em um menu, só nas personalizadas', async () => {
    montar(true);
    await carregar();
    expect(q('btn-editar-categoria-c2')).toBeNull();
    expect(q('btn-menu-categoria-c1')).toBeNull();

    clicar('btn-menu-categoria-c2');
    await atualizar();
    expect(q('btn-editar-categoria-c2', overlay)).not.toBeNull();
    expect(q('btn-desativar-categoria-c2', overlay)).not.toBeNull();
    expect(q('btn-excluir-categoria-c2', overlay)).not.toBeNull();
  });

  const academia = {
    id: 'c4',
    nome: 'Academia',
    tipo: 'DESPESA',
    icone: 'fitness_center',
    padrao: false,
    ativa: false,
  };
  const todas = [mercado, pets, salario, academia];
  const listarTodas = () => http.expectOne({ method: 'GET', url: `${base}?ativas=false` });

  async function marcarMostrarInativas() {
    q('toggle-mostrar-inativas')!.querySelector<HTMLInputElement>('input')!.click();
    fixture.detectChanges();
  }

  async function mostrarInativas(categorias: unknown[] = todas) {
    await marcarMostrarInativas();
    listarTodas().flush(categorias);
    await atualizar();
  }

  it('mostra as inativas com selo e Reativar, sem contá-las nas abas', async () => {
    montar();
    await carregar();
    expect(q('categoria-c4')).toBeNull();

    await mostrarInativas();

    expect(q('categoria-c4')?.textContent).toContain('Inativa');
    expect(q('btn-reativar-categoria-c4')?.getAttribute('aria-label')).toBe('Reativar Academia');
    expect(q('btn-desativar-categoria-c4')).toBeNull();
    expect(q('btn-editar-categoria-c4')).not.toBeNull();
    expect(q('btn-excluir-categoria-c4')).not.toBeNull();
    expect(q('categoria-c2')?.textContent).not.toContain('Inativa');
    expect(q('btn-reativar-categoria-c2')).toBeNull();
    expect(q('btn-reativar-categoria-c1')).toBeNull();
    expect(q('aba-despesas')?.textContent).toContain('Despesas (2)');

    await marcarMostrarInativas();
    await carregar();
    expect(q('categoria-c4')).toBeNull();
  });

  it('reativa e recarrega mantendo a opção marcada', async () => {
    montar();
    await carregar();
    await mostrarInativas();

    clicar('btn-reativar-categoria-c4');
    http.expectOne({ method: 'PATCH', url: `${base}/c4/ativar` }).flush(null);
    listarTodas().flush([mercado, pets, salario, { ...academia, ativa: true }]);
    await atualizar();

    expect(q('categoria-c4')?.textContent).not.toContain('Inativa');
    expect(q('aba-despesas')?.textContent).toContain('Despesas (3)');
  });

  it('avisa quando a lista não atualiza e permite tentar de novo', async () => {
    montar();
    await carregar();
    await marcarMostrarInativas();
    listarTodas().flush(null, problema(500));
    await atualizar();
    expect(q('erro-lista-categorias')).not.toBeNull();

    clicar('btn-tentar-novamente');
    listarTodas().flush(todas);
    await atualizar();
    expect(q('erro-lista-categorias')).toBeNull();
    expect(q('categoria-c4')).not.toBeNull();
  });

  it('não oferece desativar no conflito de exclusão de uma inativa', async () => {
    montar();
    await carregar();
    await mostrarInativas();
    (await confirmarExclusao('c4')).flush(null, problema(409));
    await atualizar();

    expect(q('aviso-conflito-exclusao')?.textContent).toContain('Academia');
    expect(q('btn-desativar-no-conflito')).toBeNull();
  });

  it('no celular oferece Reativar no menu da inativa', async () => {
    montar(true);
    await carregar();
    await mostrarInativas();

    clicar('btn-menu-categoria-c4');
    await atualizar();
    expect(q('btn-reativar-categoria-c4', overlay)).not.toBeNull();
    expect(q('btn-desativar-categoria-c4', overlay)).toBeNull();
  });

  it('desenha os ícones com Material Symbols, sem mudar o fontSet das outras telas', async () => {
    montar();
    await carregar();

    const icone = q('categoria-c2')!.querySelector('mat-icon')!;
    expect(icone.classList).toContain('material-symbols-outlined');
    expect(q('btn-nova-categoria')!.querySelector('mat-icon')!.classList).toContain(
      'material-icons',
    );
  });
});
