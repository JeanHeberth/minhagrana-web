import { Component, ElementRef, afterNextRender, inject } from '@angular/core';
import { Router } from '@angular/router';

@Component({
  selector: 'app-pagina-login',
  template: `
    <section data-testid="pagina-login">
      <h1 tabindex="-1">Login</h1>
      @if (cadastroConcluido) {
        <p role="status" data-testid="aviso-cadastro-sucesso">
          Conta criada com sucesso. Faça login para continuar.
        </p>
      }
      <p>Em construção.</p>
    </section>
  `,
})
export class PaginaLogin {
  protected readonly cadastroConcluido =
    (inject(Router).currentNavigation()?.extras.info as { cadastroConcluido?: boolean } | undefined)
      ?.cadastroConcluido === true;

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef);
    if (this.cadastroConcluido) {
      afterNextRender(() => host.nativeElement.querySelector('h1')?.focus());
    }
  }
}
