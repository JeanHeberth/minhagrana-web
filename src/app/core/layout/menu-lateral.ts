import { Component } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { ITENS_MENU_LATERAL } from './itens-menu';

@Component({
  selector: 'app-menu-lateral',
  imports: [RouterLink, RouterLinkActive, MatIcon],
  template: `
    <nav class="menu" aria-label="Menu principal" data-testid="menu-lateral">
      <div class="logo"><span class="marca">M</span> MinhaGrana</div>
      @for (item of itens; track item.rota) {
        <a
          class="item"
          [routerLink]="item.rota"
          routerLinkActive="ativo"
          [routerLinkActiveOptions]="{ exact: item.rota === '/' }"
          [attr.data-testid]="item.testId"
        >
          <mat-icon aria-hidden="true">{{ item.icone }}</mat-icon>
          {{ item.rotulo }}
        </a>
      }
    </nav>
  `,
  styleUrl: './menu-lateral.scss',
})
export class MenuLateral {
  protected readonly itens = ITENS_MENU_LATERAL;
}
