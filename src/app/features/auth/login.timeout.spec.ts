import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { RouterTestingHarness } from '@angular/router/testing';
import { appConfig } from '../../app.config';
import { avancarAteLimite } from '../../testing/auth-http';
import { descartarCabecalho } from '../../testing/descartar-cabecalho';
import { API, elementoDe, preencherEEntrar } from '../../testing/pagina-login';

describe('MG-192 timeout na tela de login', () => {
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

  const elemento = <T extends HTMLElement>(id: string) => elementoDe<T>(harness, id);

  async function concluirLogin(requisicao: { flush(corpo: unknown): void }) {
    vi.useRealTimers();
    requisicao.flush({ accessToken: 'access-sintetico', expiresIn: 900 });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(elemento('pagina-dashboard')).not.toBeNull();
  }

  it('login pendurado mostra o erro aos 10 s, reabilita o botão e permite nova tentativa', async () => {
    preencherEEntrar(harness, http);
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(true);

    avancarAteLimite(10000, () => {
      harness.detectChanges();
      expect(elemento('erro-login')).toBeNull();
    });
    harness.detectChanges();

    expect(elemento('erro-login').textContent?.trim()).toBe(
      'Não foi possível entrar. Tente novamente.',
    );
    expect(elemento<HTMLButtonElement>('btn-entrar').disabled).toBe(false);

    vi.useRealTimers();
    elemento<HTMLButtonElement>('btn-entrar').click();
    harness.detectChanges();
    await concluirLogin(http.expectOne({ method: 'POST', url: `${API}/auth/login` }));
  });

  it('resposta de 5 s conclui o login normalmente', async () => {
    const requisicao = preencherEEntrar(harness, http);
    vi.advanceTimersByTime(5000);
    await concluirLogin(requisicao);
  });
});
