import { HttpTestingController } from '@angular/common/http/testing';
import {
  avancarAteLimite,
  CREDENCIAIS,
  configurarAuthComTimersFalsos,
  requisicaoDe,
} from '../../testing/auth-http';
import { AuthService } from './auth-service';

describe('MG-192 timeout no login', () => {
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => ({ auth, http } = configurarAuthComTimersFalsos()));
  afterEach(() => vi.useRealTimers());

  const login = () => requisicaoDe(http, '/auth/login');

  it('login sem resposta aborta aos 10 s com erro sem status e não cria sessão', () => {
    let erro: { status?: number } | undefined;
    auth.entrar(CREDENCIAIS).subscribe({ error: (e) => (erro = e) });
    const req = login();

    avancarAteLimite(10000, () => expect(erro).toBeUndefined());

    expect(erro).toBeDefined();
    expect(erro?.status).toBeUndefined();
    expect(req.cancelled).toBe(true);
    expect(auth.sessao()).toBeUndefined();
  });

  it('resposta lenta (5 s) conclui com sucesso e não dispara o timeout depois', () => {
    let erro: unknown;
    auth.entrar(CREDENCIAIS).subscribe({ error: (e) => (erro = e) });
    const req = login();
    vi.advanceTimersByTime(5000);
    req.flush({ accessToken: 'token-1' });
    vi.advanceTimersByTime(20000);

    expect(erro).toBeUndefined();
    expect(auth.sessao()?.accessToken).toBe('token-1');
  });

  it('o timeout do login não altera o da restauração (8 s)', () => {
    auth.restaurar().subscribe();
    requisicaoDe(http, '/auth/refresh');
    vi.advanceTimersByTime(8000);
    expect(auth.sessao()).toBeNull();
  });

  it('nova tentativa após o timeout funciona', () => {
    auth.entrar(CREDENCIAIS).subscribe({ error: () => undefined });
    login();
    vi.advanceTimersByTime(10000);
    auth.entrar(CREDENCIAIS).subscribe();
    login().flush({ accessToken: 'token-2' });

    expect(auth.sessao()?.accessToken).toBe('token-2');
  });
});
