import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';
import { Observable } from 'rxjs';
import {
  avancarAteLimite,
  CREDENCIAIS,
  configurarAuthComTimersFalsos,
  requisicaoDe,
} from '../../testing/auth-http';
import { authGuard } from './auth-guard';
import { AuthService } from './auth-service';

describe('MG-182 timeout na restauração da sessão', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => ({ auth, http } = configurarAuthComTimersFalsos()));
  afterEach(() => vi.useRealTimers());

  it('refresh sem resposta por mais de 8 s zera a sessão e o guard redireciona para /login', () => {
    let resultado: unknown;
    (
      TestBed.runInInjectionContext(() => authGuard({} as never, {} as never)) as Observable<
        boolean | UrlTree
      >
    ).subscribe((r) => (resultado = r));

    requisicaoDe(http, '/auth/refresh');
    avancarAteLimite(8000, () => expect(auth.sessao()).toBeUndefined());

    expect(auth.sessao()).toBeNull();
    expect(TestBed.inject(Router).serializeUrl(resultado as UrlTree)).toBe('/login');
  });

  it('timeout em renovação de sessão ativa não derruba o usuário logado', () => {
    auth.entrar(CREDENCIAIS).subscribe();
    requisicaoDe(http, '/auth/login').flush({ accessToken: 'token-1' });
    const sessao = auth.sessao()!;
    let erro: unknown;
    auth.renovar(sessao).subscribe({ error: (e) => (erro = e) });
    vi.advanceTimersByTime(8000);

    expect(erro).toBeDefined();
    expect(auth.sessao()).toBe(sessao);
  });
});
