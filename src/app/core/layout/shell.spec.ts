import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BreakpointObserver, BreakpointState } from '@angular/cdk/layout';
import { BehaviorSubject } from 'rxjs';
import { Shell } from './shell';

describe('Shell', () => {
  const estado = new BehaviorSubject<BreakpointState>({ matches: false, breakpoints: {} });

  function criar() {
    TestBed.configureTestingModule({
      imports: [Shell],
      providers: [
        provideRouter([]),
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
});
