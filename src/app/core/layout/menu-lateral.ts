import { Component, input, output } from '@angular/core';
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
      <div class="usuario" data-testid="rodape-usuario">
        <span class="avatar" aria-hidden="true"></span>
        <div class="dados">
          @if (nome(); as nomeUsuario) {
            <span class="nome-usuario" data-testid="cabecalho-nome">{{ nomeUsuario }}</span>
          }
          <button
            type="button"
            class="sair"
            data-testid="btn-sair"
            [disabled]="saindo()"
            (click)="sair.emit()"
          >
            {{ saindo() ? 'Saindo…' : 'Sair' }}
          </button>
        </div>
      </div>
    </nav>
  `,
  styleUrl: './menu-lateral.scss',
})
export class MenuLateral {
  protected readonly itens = ITENS_MENU_LATERAL;
  readonly nome = input<string | null>(null);
  readonly saindo = input(false);
  readonly sair = output<void>();
}
