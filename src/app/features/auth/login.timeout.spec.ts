import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { appConfig } from '../../app.config';
import { descartarCabecalho } from '../../testing/descartar-cabecalho';

describe('MG-192 timeout na tela de login', () => {
  const api = `${environment.apiUrl}/v1`;
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/login');
    // Só depois da navegação inicial: o roteador precisa de timers reais para concluir.
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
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

  it('login pendurado mostra o erro aos 10 s, reabilita o botão e permite nova tentativa', async () => {
    enviar();
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(true);

    vi.advanceTimersByTime(9999);
    harness.detectChanges();
    expect(elemento('erro-login')).toBeNull();
    vi.advanceTimersByTime(1);
    harness.detectChanges();

    expect(elemento('erro-login').textContent?.trim()).toBe(
      'Não foi possível entrar. Tente novamente.',
    );
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(false);

    vi.useRealTimers();
    elemento<HTMLButtonElement>('btn-entrar').click();
    harness.detectChanges();
    http
      .expectOne({ method: 'POST', url: `${api}/auth/login` })
      .flush({ accessToken: 'access-sintetico', expiresIn: 900 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(elemento('pagina-dashboard')).not.toBeNull();
  });

  it('resposta de 5 s conclui o login normalmente', async () => {
    const requisicao = enviar();
    vi.advanceTimersByTime(5000);
    vi.useRealTimers();
    requisicao.flush({ accessToken: 'access-sintetico', expiresIn: 900 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(elemento('pagina-dashboard')).not.toBeNull();
  });
});
