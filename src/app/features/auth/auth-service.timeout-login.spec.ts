import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth-service';

describe('MG-192 timeout no login', () => {
  const credenciais = { email: 'a@example.test', senha: 'Senha123' };
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => vi.useRealTimers());

  const login = () => http.expectOne((r) => r.url.endsWith('/auth/login'));

  it('login sem resposta aborta aos 10 s com erro sem status e não cria sessão', () => {
    let erro: { status?: number } | undefined;
    auth.entrar(credenciais).subscribe({ error: (e) => (erro = e) });
    const req = login();

    vi.advanceTimersByTime(9999);
    expect(erro).toBeUndefined();
    vi.advanceTimersByTime(1);

    expect(erro).toBeDefined();
    expect(erro?.status).toBeUndefined();
    expect(req.cancelled).toBe(true);
    expect(auth.sessao()).toBeUndefined();
  });

  it('resposta lenta (5 s) conclui com sucesso e não dispara o timeout depois', () => {
    let erro: unknown;
    auth.entrar(credenciais).subscribe({ error: (e) => (erro = e) });
    const req = login();
    vi.advanceTimersByTime(5000);
    req.flush({ accessToken: 'token-1' });
    vi.advanceTimersByTime(20000);

    expect(erro).toBeUndefined();
    expect(auth.sessao()?.accessToken).toBe('token-1');
  });

  it('o timeout do login não altera o da restauração (8 s)', () => {
    auth.restaurar().subscribe();
    http.expectOne((r) => r.url.endsWith('/auth/refresh'));
    vi.advanceTimersByTime(8000);
    expect(auth.sessao()).toBeNull();
  });

  it('nova tentativa após o timeout funciona', () => {
    auth.entrar(credenciais).subscribe({ error: () => undefined });
    login();
    vi.advanceTimersByTime(10000);
    auth.entrar(credenciais).subscribe();
    login().flush({ accessToken: 'token-2' });

    expect(auth.sessao()?.accessToken).toBe('token-2');
  });
});
