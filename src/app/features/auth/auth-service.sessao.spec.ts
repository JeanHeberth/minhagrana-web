import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { AuthService } from './auth-service';

describe('MG-47 AuthService, sessão do perfil', () => {
  function criar() {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const auth = TestBed.inject(AuthService);
    auth.entrar({ email: 'a@example.test', senha: 'Senha123' }).subscribe();
    TestBed.inject(HttpTestingController)
      .expectOne((r) => r.url.endsWith('/auth/login'))
      .flush({ accessToken: 'token-1' });
    return auth;
  }

  it('atualizarToken troca o token e preserva a identidade da sessão', () => {
    const auth = criar();
    const id = auth.sessao()?.id;
    auth.atualizarToken('token-2');
    expect(auth.sessao()).toEqual({ id, accessToken: 'token-2' });
  });

  it('descartarSessao encerra localmente sem chamar o servidor', () => {
    const auth = criar();
    auth.descartarSessao();
    expect(auth.sessao()).toBeNull();
    TestBed.inject(HttpTestingController).verify();
  });
});
