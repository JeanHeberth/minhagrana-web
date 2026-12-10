import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { MatDialog } from '@angular/material/dialog';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { AuthService } from '../auth/auth-service';
import { PaginaPerfil } from './pagina-perfil';

const base =
  new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
    ? environment.apiUrl + '/v1/usuarios/me'
    : environment.apiUrl + '/api/v1/usuarios/me';
const usuario = {
  id: '665f1c2a9b1e8a3d4c5b6a01',
  nome: 'Pessoa Exemplo',
  email: 'pessoa@example.test',
  criadoEm: '2027-01-02T12:00:00.000Z',
};

describe('MG-47 / T13 Perfil', () => {
  let http: HttpTestingController;
  let auth: {
    sessao: () => unknown;
    descartarSessao: () => void;
    atualizarToken: (t: string) => void;
  };
  let navegar: ReturnType<typeof vi.fn>;
  let el: HTMLElement;
  let fixture: ReturnType<typeof TestBed.createComponent<PaginaPerfil>>;

  beforeEach(() => {
    auth = {
      sessao: () => ({ accessToken: 'token-sintetico' }),
      descartarSessao: vi.fn(),
      atualizarToken: vi.fn(),
    };
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    navegar = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    fixture = TestBed.createComponent(PaginaPerfil);
    el = fixture.nativeElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    http.verify();
    TestBed.inject(MatDialog).closeAll();
  });

  const q = <T extends HTMLElement>(id: string, raiz: ParentNode = el) =>
    raiz.querySelector<T>(`[data-testid="${id}"]`);

  function digitar(id: string, valor: string, raiz: ParentNode = el) {
    const campo = q<HTMLInputElement>(id, raiz);
    if (!campo) throw new Error(`Ausente: ${id}`);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
  }

  function clicar(id: string, raiz: ParentNode = el) {
    const botao = q<HTMLButtonElement>(id, raiz);
    if (!botao) throw new Error(`Ausente: ${id}`);
    botao.click();
    fixture.detectChanges();
  }

  async function carregar() {
    http.expectOne({ url: base, method: 'GET' }).flush(usuario);
    await fixture.whenStable();
    fixture.detectChanges();
  }

  it('mostra carregando e depois nome editável e e-mail somente leitura', async () => {
    expect(q('perfil-carregando')).not.toBeNull();
    await carregar();
    expect(q('perfil-carregando')).toBeNull();
    expect(q<HTMLInputElement>('input-nome')?.value).toBe(usuario.nome);
    const email = q<HTMLInputElement>('input-email');
    expect(email?.value).toBe(usuario.email);
    expect(email?.readOnly).toBe(true);
  });

  it('mostra erro com nova tentativa quando a consulta falha', async () => {
    http
      .expectOne({ url: base, method: 'GET' })
      .flush({}, { status: 500, statusText: 'Server Error' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('erro-perfil')).not.toBeNull();
    clicar('btn-tentar-novamente');
    http.expectOne({ url: base, method: 'GET' }).flush(usuario);
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('input-nome')).not.toBeNull();
  });

  it('TS-001 salva o nome por PUT e atualiza o nome compartilhado sem recarregar', async () => {
    await carregar();
    digitar('input-nome', '  Nome Novo ');
    clicar('btn-salvar-nome');
    const req = http.expectOne({ url: base, method: 'PUT' });
    expect(req.request.body).toEqual({ nome: 'Nome Novo' });
    req.flush({ ...usuario, nome: 'Nome Novo' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('sucesso-nome')).not.toBeNull();
    const { PerfilService } = await import('./perfil-service');
    expect(TestBed.inject(PerfilService).usuario()?.nome).toBe('Nome Novo');
  });

  it('valida o nome (mínimo de 2 caracteres) sem enviar', async () => {
    await carregar();
    digitar('input-nome', ' a ');
    clicar('btn-salvar-nome');
    expect(q('erro-nome')).toBeNull();
    expect(el.textContent).toContain('pelo menos 2');
  });

  it('TS-002 senha atual errada (400) mostra erro e mantém a sessão', async () => {
    await carregar();
    digitar('input-senha-atual', 'Errada123');
    digitar('input-nova-senha', 'NovaSenha123');
    digitar('input-confirmar-senha', 'NovaSenha123');
    clicar('btn-trocar-senha');
    const req = http.expectOne({ url: `${base}/senha`, method: 'PUT' });
    expect(req.request.body).toEqual({ senhaAtual: 'Errada123', novaSenha: 'NovaSenha123' });
    req.flush({ detail: 'Senha atual incorreta.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('erro-senha')?.textContent).toContain('Senha atual incorreta');
    expect(auth.descartarSessao).not.toHaveBeenCalled();
  });

  it('exige confirmação igual à nova senha e a regra RN02', async () => {
    await carregar();
    digitar('input-senha-atual', 'Atual123');
    digitar('input-nova-senha', 'curta');
    digitar('input-confirmar-senha', 'outra');
    clicar('btn-trocar-senha');
    expect(el.textContent).toContain('de 8 a 64');
    expect(el.textContent).toContain('não coincidem');
  });

  it('MG-128: troca de senha com 204 limpa o formulário sem exibir erros de validação', async () => {
    await carregar();
    digitar('input-senha-atual', 'Atual123');
    digitar('input-nova-senha', 'NovaSenha123');
    digitar('input-confirmar-senha', 'NovaSenha123');
    clicar('btn-trocar-senha');
    http
      .expectOne({ url: `${base}/senha`, method: 'PUT' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('sucesso-senha')?.textContent).toBe('Senha alterada com sucesso.');
    for (const id of ['input-senha-atual', 'input-nova-senha', 'input-confirmar-senha']) {
      expect(q<HTMLInputElement>(id)?.value).toBe('');
    }
    const formulario = q('btn-trocar-senha')?.closest('form');
    expect(formulario?.querySelector('mat-error')).toBeNull();
    expect(auth.atualizarToken).not.toHaveBeenCalled();
  });

  it('troca de senha com 200 (MG-101) adota o novo access token e mantém a sessão', async () => {
    await carregar();
    digitar('input-senha-atual', 'Atual123');
    digitar('input-nova-senha', 'NovaSenha123');
    digitar('input-confirmar-senha', 'NovaSenha123');
    clicar('btn-trocar-senha');
    http
      .expectOne({ url: `${base}/senha`, method: 'PUT' })
      .flush({ accessToken: 'novo-token-sintetico', tokenType: 'Bearer', expiresIn: 900 });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(auth.atualizarToken).toHaveBeenCalledWith('novo-token-sintetico');
    expect(q('sucesso-senha')).not.toBeNull();
  });

  async function abrirDialogo() {
    await carregar();
    clicar('btn-excluir-conta');
    await fixture.whenStable();
    fixture.detectChanges();
    const dialogo = document.querySelector('[data-testid="dialogo-excluir-conta"]');
    if (!dialogo) throw new Error('Diálogo ausente');
    return dialogo as HTMLElement;
  }

  it('excluir conta pede confirmação em diálogo e cancelar não chama a API', async () => {
    const d = await abrirDialogo();
    clicar('btn-cancelar-exclusao', d);
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="dialogo-excluir-conta"]')).toBeNull(),
    );
    http.expectNone({ method: 'DELETE' });
  });

  it('exige a senha antes de excluir', async () => {
    const d = await abrirDialogo();
    clicar('btn-confirmar-exclusao', d);
    http.expectNone({ method: 'DELETE' });
    expect(d.textContent).toContain('Informe a senha');
  });

  it('senha errada na exclusão (400) mantém o diálogo e a sessão', async () => {
    const d = await abrirDialogo();
    digitar('input-senha-exclusao', 'Errada123', d);
    clicar('btn-confirmar-exclusao', d);
    const req = http.expectOne({ url: base, method: 'DELETE' });
    expect(req.request.body).toEqual({ senha: 'Errada123' });
    req.flush({ detail: 'Senha atual incorreta.' }, { status: 400, statusText: 'Bad Request' });
    await fixture.whenStable();
    fixture.detectChanges();
    expect(q('erro-exclusao', d)?.textContent).toContain('Senha incorreta');
    expect(auth.descartarSessao).not.toHaveBeenCalled();
    expect(navegar).not.toHaveBeenCalled();
  });

  it('TS-003 exclusão confirmada (204) encerra a sessão e vai ao login', async () => {
    const d = await abrirDialogo();
    digitar('input-senha-exclusao', 'Atual123', d);
    clicar('btn-confirmar-exclusao', d);
    http
      .expectOne({ url: base, method: 'DELETE' })
      .flush(null, { status: 204, statusText: 'No Content' });
    await vi.waitFor(() => expect(auth.descartarSessao).toHaveBeenCalled());
    expect(navegar).toHaveBeenCalledWith(['/login'], {
      replaceUrl: true,
      info: { contaExcluida: true },
    });
    await vi.waitFor(() =>
      expect(document.querySelector('[data-testid="dialogo-excluir-conta"]')).toBeNull(),
    );
  });
});
