import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from './app.routes';
import { AuthService } from './features/auth/auth-service';

const sessaoAtiva = {
  provide: AuthService,
  useValue: { sessao: () => ({ accessToken: 'token-sintetico' }) },
};

describe('rotas', () => {
  const casos: [string, string][] = [
    ['/', 'pagina-dashboard'],
    ['/lancamentos', 'pagina-lancamentos'],
    ['/contas', 'pagina-contas'],
    ['/categorias', 'pagina-categorias'],
    ['/orcamentos', 'pagina-orcamentos'],
    ['/relatorios', 'pagina-relatorios'],
    ['/perfil', 'pagina-perfil'],
    ['/login', 'pagina-login'],
    ['/cadastro', 'pagina-cadastro'],
    ['/esqueci-senha', 'pagina-esqueci-senha'],
    ['/redefinir-senha', 'pagina-redefinir-senha'],
    ['/nao-existe', 'pagina-404'],
  ];

  it.each(casos)('carrega %s', async (url, testId) => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(),
        provideHttpClientTesting(),
        sessaoAtiva,
      ],
    });
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl(url);
    expect(TestBed.inject(Router).url).toBe(url);
    expect(harness.routeNativeElement?.querySelector(`[data-testid="${testId}"]`)).not.toBeNull();
  });
});
