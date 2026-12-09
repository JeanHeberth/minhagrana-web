import { Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { MenuLateral } from './menu-lateral';
import { NavegacaoInferior } from './navegacao-inferior';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, MenuLateral, NavegacaoInferior],
  template: `
    @if (celular()) {
      <main class="conteudo celular"><router-outlet /></main>
      <app-navegacao-inferior />
    } @else {
      <div class="desktop">
        <app-menu-lateral />
        <main class="conteudo"><router-outlet /></main>
      </div>
    }
  `,
  styleUrl: './shell.scss',
})
export class Shell {
  /** Até 600 px: navegação inferior; acima: menu lateral. */
  protected readonly celular = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 600px)')
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );
}
