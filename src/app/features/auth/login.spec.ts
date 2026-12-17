import { HttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { GuardsCheckStart, Router } from '@angular/router';
import { filter, firstValueFrom } from 'rxjs';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { appConfig } from '../../app.config';
import { AuthService } from './auth-service';
import { descartarCabecalho } from '../../testing/descartar-cabecalho';

describe('MG-39 / MG-40', () => {
  const api = `${environment.apiUrl}/v1`;
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/login');
  });

  afterEach(() => {
    try {
      descartarCabecalho(http);
      http.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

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

  it.each([
    [423, undefined, 'Não foi possível entrar. Tente novamente.'],
    [429, '60', 'Muitas tentativas. Aguarde 60 s e tente novamente.'],
  ])('TS-008 exibe a mensagem da T01 para HTTP %i', (status, retryAfter, mensagem) => {
    enviar().flush(
      { detail: 'Detalhe interno' },
      { status, statusText: 'Erro', headers: retryAfter ? { 'Retry-After': retryAfter } : {} },
    );
    harness.detectChanges();
    expect(elemento('erro-login').textContent?.trim()).toBe(mensagem);
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(false);
    http.expectNone(`${api}/auth/refresh`);
  });

  it('TS-006 aguarda a restauração em uma rota protegida e usa o token recebido', async () => {
    const { navegacao, refresh } = await navegarAteRefresh('/contas');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(refresh.request.withCredentials).toBe(true);
    expect(refresh.request.body).toEqual({});
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush({ accessToken: 'access-restaurado', expiresIn: 900 });
    await navegacao;
    expect(TestBed.inject(Router).url).toBe('/contas');

    TestBed.inject(HttpClient).get(`${api}/contas`).subscribe();
    const contas = http.expectOne(`${api}/contas`);
    expect(contas.request.headers.get('Authorization')).toBe('Bearer access-restaurado');
    contas.flush([]);
  });

  async function navegarAteRefresh(url: string) {
    const router = TestBed.inject(Router);
    const guardaIniciada = aguardarGuarda(router, url);
    const navegacao = router.navigateByUrl(url);
    await guardaIniciada;
    const refresh = http.expectOne({ method: 'POST', url: `${api}/auth/refresh` });
    return { navegacao, refresh };
  }

  function aguardarGuarda(router: Router, url: string) {
    return firstValueFrom(
      router.events.pipe(
        filter((evento) => evento instanceof GuardsCheckStart && evento.url === url),
      ),
    );
  }

  it('TS-006 compartilha a tentativa mesmo quando a primeira navegação é substituída', async () => {
    const router = TestBed.inject(Router);
    const { navegacao: primeira, refresh } = await navegarAteRefresh('/contas');
    const guardaIniciada = aguardarGuarda(router, '/categorias');
    const segunda = router.navigateByUrl('/categorias');
    await guardaIniciada;
    expect(await primeira).toBe(false);
    http.expectNone(`${api}/auth/refresh`);
    refresh.flush({ accessToken: 'access-restaurado' });
    expect(await segunda).toBe(true);
    expect(router.url).toBe('/categorias');
  });

  it('TS-003 / TS-007 redireciona ao login se o refresh da recarga for rejeitado', async () => {
    const { navegacao, refresh } = await navegarAteRefresh('/contas');
    refresh.flush(null, { status: 401, statusText: 'Unauthorized' });
    await navegacao;
    expect(TestBed.inject(Router).url).toBe('/login');
    await harness.navigateByUrl('/categorias');
    expect(TestBed.inject(Router).url).toBe('/login');
    http.expectNone(`${api}/auth/refresh`);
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
    expect(refresh.request.body).toEqual({});
    expect(refresh.request.headers.has('Authorization')).toBe(false);
    refresh.flush({ accessToken: 'access-renovado', expiresIn: 900 });
    for (const caminho of ['/contas', '/categorias']) {
      const repeticao = http.expectOne(api + caminho);
      expect(repeticao.request.headers.get('Authorization')).toBe('Bearer access-renovado');
      repeticao.flush([]);
    }
  });

  it.each(['refresh', 'repetição'])(
    'TS-004 encerra a sessão quando %s recebe 401',
    async (etapa) => {
      await entrar();
      const client = TestBed.inject(HttpClient);
      client.get(`${api}/contas`).subscribe({ error: (erro) => expect(erro.status).toBe(401) });
      http.expectOne(`${api}/contas`).flush(null, { status: 401, statusText: 'Unauthorized' });

      const refresh = http.expectOne(`${api}/auth/refresh`);
      if (etapa === 'refresh') {
        refresh.flush(null, { status: 401, statusText: 'Unauthorized' });
      } else {
        refresh.flush({ accessToken: 'access-renovado' });
        http.expectOne(`${api}/contas`).flush(null, { status: 401, statusText: 'Unauthorized' });
      }

      http.expectNone(`${api}/auth/refresh`);
      await harness.fixture.whenStable();
      expect(TestBed.inject(Router).url).toBe('/login');
    },
  );

  it('restringe o Bearer à API protegida', async () => {
    await entrar();
    const client = TestBed.inject(HttpClient);
    for (const url of [
      'https://outro.example.invalid/api/v1/contas',
      `${environment.apiUrl}/contas`,
      `${api}/auth/cadastro`,
    ]) {
      client.get(url).subscribe();
      const requisicao = http.expectOne(url);
      expect(requisicao.request.headers.has('Authorization')).toBe(false);
      requisicao.flush(null);
    }
  });

  it('valida campos obrigatórios e alterna a visibilidade da senha', () => {
    elemento<HTMLButtonElement>('btn-entrar').click();
    harness.detectChanges();
    const email = elemento<HTMLInputElement>('input-email');
    expect(email).toBe(document.activeElement);
    expect(harness.routeNativeElement?.textContent).toContain('Informe o e-mail.');
    http.expectNone(`${api}/auth/login`);

    const senha = elemento<HTMLInputElement>('input-senha');
    const alternar = elemento<HTMLButtonElement>('btn-alternar-senha');
    expect(senha.type).toBe('password');
    expect(alternar.getAttribute('aria-label')).toBe('Mostrar senha');
    alternar.click();
    harness.detectChanges();
    expect(senha.type).toBe('text');
    expect(alternar.getAttribute('aria-label')).toBe('Ocultar senha');
  });

  it('MG-108 envia o logout à API versionada mesmo sem token em memória', () => {
    TestBed.inject(AuthService).sair().subscribe();
    const logout = http.expectOne({ method: 'POST', url: `${api}/auth/logout` });
    expect(logout.request.withCredentials).toBe(true);
    logout.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('TS-005 revoga a sessão e barra o retorno a uma rota protegida', async () => {
    await entrar();
    elemento<HTMLButtonElement>('btn-sair').click();
    const logout = http.expectOne({ method: 'POST', url: `${api}/auth/logout` });
    expect(logout.request.withCredentials).toBe(true);
    expect(logout.request.body).toEqual({});
    logout.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/login');
    await harness.navigateByUrl('/');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
});
