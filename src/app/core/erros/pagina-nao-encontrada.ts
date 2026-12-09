import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatButton } from '@angular/material/button';

@Component({
  selector: 'app-pagina-nao-encontrada',
  imports: [RouterLink, MatButton],
  template: `
    <section class="nao-encontrada" data-testid="pagina-404">
      <h1>404</h1>
      <p>Página não encontrada.</p>
      <a mat-flat-button routerLink="/" data-testid="link-inicio">Voltar ao início</a>
    </section>
  `,
  styles: `
    .nao-encontrada {
      display: grid;
      justify-items: center;
      gap: 8px;
      padding: 64px 16px;
      text-align: center;
    }
    h1 {
      font-size: 4rem;
      margin: 0;
    }
  `,
})
export class PaginaNaoEncontrada {}
