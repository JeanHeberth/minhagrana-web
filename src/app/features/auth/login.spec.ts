import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { appConfig } from '../../app.config';

describe('MG-39 / MG-40', () => {
  const api = environment.apiUrl;
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/login');
  });

  afterEach(() => http.verify());

  function elemento<T extends HTMLElement>(id: string): T {
    return harness.routeNativeElement!.querySelector<T>(`[data-testid="${id}"]`)!;
  }

  function enviar() {
    for (const [id, valor] of [
      ['input-email', 'teste@example.invalid'],
      ['input-senha', 'SenhaSintetica1'],
    ]) {
      const input = elemento<HTMLInputElement>(id);
      input.value = valor;
      input.dispatchEvent(new Event('input', { bubbles: true }));
    }
    harness.detectChanges();
    elemento<HTMLButtonElement>('btn-entrar').click();
    harness.detectChanges();
    const requisicao = http.expectOne({ method: 'POST', url: `${api}/auth/login` });
    expect(requisicao.request.withCredentials).toBe(true);
    expect(requisicao.request.body).toEqual({
      email: 'teste@example.invalid',
      senha: 'SenhaSintetica1',
    });
    return requisicao;
  }

  async function entrar() {
    enviar().flush({ accessToken: 'access-sintetico', expiresIn: 900 });
    await harness.fixture.whenStable();
    harness.detectChanges();
  }

  it('TS-001 entra e abre o dashboard', async () => {
    await entrar();
    expect(TestBed.inject(Router).url).toBe('/');
    expect(elemento('pagina-dashboard')).not.toBeNull();
  });

  it.each([
    [401, 'E-mail ou senha inválidos.'],
    [429, 'Muitas tentativas. Aguarde 15 minutos e tente novamente.'],
  ])('TS-002 exibe o estado de erro %i', (status, mensagem) => {
    const requisicao = enviar();
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(true);
    requisicao.flush({ detail: 'Detalhe interno' }, { status, statusText: 'Erro' });
    harness.detectChanges();
    expect(elemento('erro-login').textContent).toContain(mensagem);
  });

  it('TS-003 redireciona uma rota protegida para o login sem sessão', async () => {
    await harness.navigateByUrl('/contas');
    expect(TestBed.inject(Router).url).toBe('/login');
  });

  it('TS-004 compartilha um refresh entre requisições concorrentes e repete com o novo token', async () => {
    await entrar();
    const client = TestBed.inject(HttpClient);
    for (const caminho of ['/contas', '/categorias']) {
      client.get(api + caminho).subscribe();
      const requisicao = http.expectOne(api + caminho);
      expect(requisicao.request.headers.get('Authorization')).toBe('Bearer access-sintetico');
      requisicao.flush(null, { status: 401, statusText: 'Unauthorized' });
    }
    const refresh = http.expectOne({ method: 'POST', url: `${api}/auth/refresh` });
    expect(refresh.request.withCredentials).toBe(true);
    expect(refresh.request.body).toBeNull();
    refresh.flush({ accessToken: 'access-renovado', expiresIn: 900 });
    for (const caminho of ['/contas', '/categorias']) {
      const repeticao = http.expectOne(api + caminho);
      expect(repeticao.request.headers.get('Authorization')).toBe('Bearer access-renovado');
      repeticao.flush([]);
    }
  });

  it('TS-005 revoga a sessão e barra o retorno a uma rota protegida', async () => {
    await entrar();
    elemento<HTMLButtonElement>('btn-sair').click();
    const logout = http.expectOne({ method: 'POST', url: `${api}/auth/logout` });
    expect(logout.request.withCredentials).toBe(true);
    expect(logout.request.body).toBeNull();
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/login');
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
});
