import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { PaginaNaoEncontrada } from './pagina-nao-encontrada';

describe('PaginaNaoEncontrada', () => {
  it('mostra 404 e link para o inicio', () => {
    TestBed.configureTestingModule({
      imports: [PaginaNaoEncontrada],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(PaginaNaoEncontrada);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('404');
    const link = el.querySelector('[data-testid="link-inicio"]') as HTMLAnchorElement;
    expect(link.getAttribute('href')).toBe('/');
  });
});
