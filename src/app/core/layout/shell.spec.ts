import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { Component } from '@angular/core';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { Shell } from './shell';

@Component({ template: '' })
class Vazio {}

describe('Shell', () => {
  const estado = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });

  function criar() {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter(
          ['/', 'lancamentos', 'categorias', 'relatorios', 'perfil'].map((path) => ({
            path: path === '/' ? '' : path,
            component: Vazio,
          })),
        ),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: BreakpointObserver, useValue: { observe: () => estado } },
      ],
    });
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  }

  it('mostra menu lateral no desktop', () => {
    estado.next({ matches: false, breakpoints: {} });
    const el = criar();
    expect(el.querySelector('[data-testid="menu-lateral"]')).not.toBeNull();
    expect(el.querySelector('[data-testid="navegacao-inferior"]')).toBeNull();
    expect(
      el.querySelectorAll('[data-testid^="menu-"]:not([data-testid="menu-lateral"])').length,
    ).toBe(7);
  });

  it('mostra navegacao inferior com 5 itens e botao flutuante no celular', () => {
    estado.next({ matches: true, breakpoints: {} });
    const el = criar();
    expect(el.querySelector('[data-testid="menu-lateral"]')).toBeNull();
    expect(el.querySelector('[data-testid="navegacao-inferior"]')).not.toBeNull();
    expect(
      el.querySelectorAll('[data-testid^="nav-"]:not([data-testid="navegacao-inferior"])').length,
    ).toBe(5);
    expect(el.querySelector('[data-testid="btn-novo-lancamento"]')).not.toBeNull();
  });

  it('MG-176 reserva a faixa do botão flutuante no fim da área rolável no celular', () => {
    estado.next({ matches: true, breakpoints: {} });
    const celular = criar().querySelector<HTMLElement>('[data-testid="shell-conteudo"]')!;
    expect(celular.classList).toContain('celular');
    const css = Array.from(document.querySelectorAll('style'))
      .map((e) => e.textContent ?? '')
      .join('');
    expect(css).toMatch(/--reserva-botao-flutuante:\s*calc\(71px \+ 31px \+ 56px/);
    // MG-184: topo e laterais somam a área segura; o fim continua reservando a faixa do botão.
    expect(css).toMatch(
      /padding:\s*calc\(52px \+ var\(--safe-top\)\)[^;]*--reserva-botao-flutuante/,
    );
  });

  it('MG-176 não reserva a faixa do botão no desktop', () => {
    estado.next({ matches: false, breakpoints: {} });
    const desktop = criar().querySelector<HTMLElement>('[data-testid="shell-conteudo"]')!;
    expect(desktop.classList).not.toContain('celular');
  });

  it('MG-47 mostra o nome do usuário no cabeçalho e o atualiza sem recarregar', async () => {
    estado.next({ matches: false, breakpoints: {} });
    const el = criar();
    const http = TestBed.inject(HttpTestingController);
    const usuario = {
      id: '1',
      nome: 'Pessoa Exemplo',
      email: 'p@example.test',
      criadoEm: '2027-01-02T12:00:00.000Z',
    };
    http.expectOne((r) => r.method === 'GET' && r.url.endsWith('/v1/usuarios/me')).flush(usuario);
    const fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    expect(el.querySelector('[data-testid="cabecalho-nome"]')?.textContent).toContain(
      'Pessoa Exemplo',
    );
    const { PerfilService } = await import('../../features/perfil/perfil-service');
    TestBed.inject(PerfilService).atualizarNome('Outro Nome').subscribe();
    http.expectOne((r) => r.method === 'PUT').flush({ ...usuario, nome: 'Outro Nome' });
    TestBed.tick();
    expect(
      fixture.nativeElement.querySelector('[data-testid="cabecalho-nome"]')?.textContent,
    ).toContain('Outro Nome');
  });

  it('MG-126 desktop: nome e Sair ficam no rodapé do menu lateral', () => {
    estado.next({ matches: false, breakpoints: {} });
    const el = criar();
    const menu = el.querySelector('[data-testid="menu-lateral"]');
    expect(menu?.querySelector('[data-testid="btn-sair"]')).not.toBeNull();
    expect(el.querySelectorAll('[data-testid="btn-sair"]').length).toBe(1);
  });

  it('MG-140 celular: exibe a tela sem linha de sessão e permite sair por Mais', () => {
    estado.next({ matches: true, breakpoints: {} });
    const el = criar();
    const http = TestBed.inject(HttpTestingController);
    http.expectOne((r) => r.url.endsWith('/v1/usuarios/me')).flush({ nome: 'Pessoa Exemplo' });
    TestBed.tick();
    expect(el.querySelector('main')?.firstElementChild?.tagName).toBe('ROUTER-OUTLET');
    expect(el.textContent).not.toContain('Pessoa Exemplo');
    expect(el.querySelector('[data-testid="btn-sair"]')).toBeNull();

    el.querySelector<HTMLButtonElement>('[data-testid="nav-mais"]')!.click();
    TestBed.tick();
    document.querySelector<HTMLButtonElement>('[data-testid="btn-sair"]')!.click();
    http.expectOne((r) => r.method === 'POST' && r.url.endsWith('/logout'));
  });

  describe('MG-205 D19: item Mais ativo nas rotas que ele abre', () => {
    async function irPara(rota: string) {
      estado.next({ matches: true, breakpoints: {} });
      const el = criar();
      await TestBed.inject(Router).navigateByUrl(rota);
      TestBed.tick();
      return el.querySelector<HTMLElement>('[data-testid="nav-mais"]')!;
    }

    it.each(['/relatorios', '/categorias', '/perfil'])(
      '%s: Mais ativo com aria-current',
      async (rota) => {
        const mais = await irPara(rota);
        expect(mais.getAttribute('aria-current')).toBe('page');
        expect(mais.classList).toContain('ativo');
      },
    );

    it.each(['/', '/lancamentos'])('%s: Mais inativo, sem aria-current', async (rota) => {
      const mais = await irPara(rota);
      expect(mais.hasAttribute('aria-current')).toBe(false);
      expect(mais.classList).not.toContain('ativo');
    });
  });
});
