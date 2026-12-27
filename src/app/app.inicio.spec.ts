import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { App } from './app';
import { routes } from './app.routes';
import { AuthService } from './features/auth/auth-service';

const sessaoAtiva = {
  provide: AuthService,
  useValue: { sessao: () => ({ accessToken: 'token-sintetico' }), restaurando: () => false },
};

describe('MG-103: rota / com o App completo', () => {
  it('renderiza Shell e Dashboard ao abrir /', async () => {
    TestBed.configureTestingModule({
      imports: [App],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter(routes),
        sessaoAtiva,
      ],
    });
    const fixture = TestBed.createComponent(App);
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/');
    fixture.detectChanges();
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('app-shell')).not.toBeNull();
    expect(el.querySelector('[data-testid="pagina-dashboard"]')).not.toBeNull();
  });
});
