import { Component, input, output } from '@angular/core';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MatIcon } from '@angular/material/icon';
import { MatMenu, MatMenuItem, MatMenuTrigger } from '@angular/material/menu';
import { MatFabButton } from '@angular/material/button';
import { ITENS_MAIS, ITENS_NAVEGACAO_INFERIOR } from './itens-menu';

@Component({
  selector: 'app-navegacao-inferior',
  imports: [
    RouterLink,
    RouterLinkActive,
    MatIcon,
    MatMenu,
    MatMenuItem,
    MatMenuTrigger,
    MatFabButton,
  ],
  template: `
    <a
      mat-fab
      class="fab"
      routerLink="/lancamentos"
      [queryParams]="{ novo: 1 }"
      aria-label="Novo lançamento"
      data-testid="btn-novo-lancamento"
    >
      <mat-icon>add</mat-icon>
    </a>
    <nav class="barra" aria-label="Navegação inferior" data-testid="navegacao-inferior">
      @for (item of itens; track item.rota) {
        <a
          class="aba"
          [routerLink]="item.rota"
          routerLinkActive="ativo"
          [routerLinkActiveOptions]="{ exact: item.rota === '/' }"
          [attr.data-testid]="item.testId"
        >
          <mat-icon aria-hidden="true">{{ item.icone }}</mat-icon>
          <span>{{ item.rotulo }}</span>
        </a>
      }
      <button type="button" class="aba" [matMenuTriggerFor]="mais" data-testid="nav-mais">
        <mat-icon aria-hidden="true">more_horiz</mat-icon>
        <span>Mais</span>
      </button>
    </nav>
    <mat-menu #mais="matMenu">
      @for (item of maisItens; track item.rota) {
        <a mat-menu-item [routerLink]="item.rota" [attr.data-testid]="item.testId">
          <mat-icon aria-hidden="true">{{ item.icone }}</mat-icon>
          {{ item.rotulo }}
        </a>
      }
      <button
        mat-menu-item
        type="button"
        data-testid="btn-sair"
        [disabled]="saindo()"
        (click)="sair.emit()"
      >
        <mat-icon aria-hidden="true">logout</mat-icon>
        {{ saindo() ? 'Saindo…' : 'Sair' }}
      </button>
    </mat-menu>
  `,
  styleUrl: './navegacao-inferior.scss',
})
export class NavegacaoInferior {
  readonly saindo = input(false);
  readonly sair = output<void>();

  protected readonly itens = ITENS_NAVEGACAO_INFERIOR;
  protected readonly maisItens = ITENS_MAIS;
}
