import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import { authGuard } from './auth-guard';
import { AuthService } from './auth-service';

describe('MG-182 timeout na restauração da sessão', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
  });

  afterEach(() => vi.useRealTimers());

  it('refresh sem resposta por mais de 8 s zera a sessão e o guard redireciona para /login', () => {
    const auth = TestBed.inject(AuthService);
    let resultado: unknown;
    (
      TestBed.runInInjectionContext(() => authGuard({} as never, {} as never)) as Observable<
        boolean | UrlTree
      >
    ).subscribe((r) => (resultado = r));

    TestBed.inject(HttpTestingController).expectOne((r) => r.url.endsWith('/auth/refresh'));
    vi.advanceTimersByTime(7999);
    expect(auth.sessao()).toBeUndefined();
    vi.advanceTimersByTime(1);

    expect(auth.sessao()).toBeNull();
    expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toBe('/login');
  });

  it('timeout em renovação de sessão ativa não derruba o usuário logado', () => {
    const auth = TestBed.inject(AuthService);
    auth.entrar({ email: 'a@example.test', senha: 'Senha123' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/auth/login'))
      .flush({ accessToken: 'token-1' });
    const sessao = auth.sessao()!;
    let erro: unknown;
    auth.renovar(sessao).subscribe({ error: (e) => (erro = e) });
    vi.advanceTimersByTime(8000);

    expect(erro).toBeDefined();
    expect(auth.sessao()).toBe(sessao);
  });
});
