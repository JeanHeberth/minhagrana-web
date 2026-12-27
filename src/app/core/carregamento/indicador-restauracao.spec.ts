import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../../features/auth/auth-service';
import { IndicadorRestauracao } from './indicador-restauracao';

describe('MG-193 indicador de restauração da sessão', () => {
  let fixture: ComponentFixture<IndicadorRestauracao>;
  let auth: AuthService;
  let http: HttpTestingController;

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    });
    auth = TestBed.inject(AuthService);
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(IndicadorRestauracao);
    fixture.detectChanges();
  });

  afterEach(() => vi.useRealTimers());

  const indicador = () =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      '[data-testid="indicador-restauracao"]',
    );
  const avancar = (ms: number) => {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  };
  const iniciar = () => {
    auth.restaurar().subscribe();
    fixture.detectChanges();
    return http.expectOne((r) => r.url.endsWith('/auth/refresh'));
  };

  it('não aparece sem restauração em andamento', () => {
    avancar(1000);
    expect(indicador()).toBeNull();
  });

  it('só aparece depois de 200 ms, com role="status" e o texto "Carregando…"', () => {
    iniciar();
    avancar(199);
    expect(indicador()).toBeNull();
    avancar(1);
    expect(indicador()?.getAttribute('role')).toBe('status');
    expect(indicador()?.textContent).toContain('Carregando…');
    expect(indicador()?.querySelector('mat-progress-spinner')).not.toBeNull();
  });

  it('MG-196 mostra o logo da marca junto do spinner e do texto', () => {
    iniciar();
    avancar(200);
    const logo = indicador()?.querySelector<HTMLImageElement>('[data-testid="indicador-logo"]');
    expect(logo).not.toBeNull();
    expect(logo?.getAttribute('src')).toContain('logo-minha-grana.svg');
    expect(logo?.getAttribute('alt')).toBe('Minha Grana');
    expect(indicador()?.querySelector('mat-progress-spinner')).not.toBeNull();
    expect(indicador()?.textContent).toContain('Carregando…');
  });

  it('restauração mais rápida que 200 ms não mostra o indicador (sem flash)', () => {
    const req = iniciar();
    avancar(150);
    req.flush({ accessToken: 't' });
    fixture.detectChanges();
    avancar(1000);
    expect(indicador()).toBeNull();
  });

  it('uma vez exibido, fica visível por no mínimo 300 ms', () => {
    const req = iniciar();
    avancar(200);
    expect(indicador()).not.toBeNull();
    avancar(50);
    req.flush({ accessToken: 't' });
    fixture.detectChanges();
    avancar(249);
    expect(indicador()).not.toBeNull();
    avancar(1);
    expect(indicador()).toBeNull();
  });

  it('restauração concluída depois de 500 ms some imediatamente', () => {
    const req = iniciar();
    avancar(500);
    req.flush({ accessToken: 't' });
    fixture.detectChanges();
    avancar(0);
    expect(indicador()).toBeNull();
  });

  it('some em falha 401', () => {
    const req = iniciar();
    avancar(600);
    req.flush(null, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();
    avancar(0);
    expect(indicador()).toBeNull();
    expect(auth.sessao()).toBeNull();
  });

  it('some no timeout de 8 s da restauração, que segue em 8 s', () => {
    iniciar();
    avancar(7999);
    expect(indicador()).not.toBeNull();
    avancar(1);
    expect(auth.sessao()).toBeNull();
    avancar(0);
    expect(indicador()).toBeNull();
  });

  it('renovação de sessão ativa e login não mostram o indicador', () => {
    auth.entrar({ email: 'a@example.test', senha: 'Senha123' }).subscribe();
    http.expectOne((r) => r.url.endsWith('/auth/login')).flush({ accessToken: 't1' });
    auth.renovar(auth.sessao()!).subscribe({ error: () => undefined });
    fixture.detectChanges();
    avancar(1000);
    expect(indicador()).toBeNull();
    http.expectOne((r) => r.url.endsWith('/auth/refresh'));
  });
});
