import { Component, ViewEncapsulation, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MAT_SNACK_BAR_DATA, MatSnackBar, MatSnackBarRef } from '@angular/material/snack-bar';
import { AlertaOrcamento } from './lancamentos-service';

/** Tempo na tela: o aviso é informativo, mas o usuário precisa de tempo para ler o percentual. */
export const DURACAO_AVISO_ORCAMENTO_MS = 8000;

/** Cores do Figma/card: Atenção #D98A00 e Estourado #C62828. */
export const COR_ATENCAO = '#D98A00';
export const COR_ESTOURADO = '#C62828';

/** Textos dos botões sobre os fundos acima (contraste mínimo de 4,5:1, WCAG AA). */
export const COR_TEXTO_ATENCAO = '#1F1300';
export const COR_TEXTO_ESTOURADO = '#FFFFFF';

/** Razão de contraste WCAG entre duas cores hex (#rrggbb). */
export function razaoContraste(a: string, b: string): number {
  const luz = (hex: string) => {
    const [r, g, bl] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * bl;
  };
  const [x, y] = [luz(a), luz(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
}

/** Texto do aviso (HU-16, RN13): percentual do gasto do mês sobre o limite da categoria. */
export function mensagemAvisoOrcamento(alerta: AlertaOrcamento): string {
  const percentual = `${alerta.percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  return alerta.status === 'ESTOURADO'
    ? `Orçamento estourado: ${alerta.categoria} está em ${percentual} do limite do mês.`
    : `Atenção: ${alerta.categoria} chegou a ${percentual} do limite do mês.`;
}

@Component({
  selector: 'app-aviso-orcamento',
  imports: [MatButtonModule, MatIconModule],
  encapsulation: ViewEncapsulation.None,
  template: `
    <div class="aviso-orcamento" data-testid="aviso-orcamento" [attr.data-status]="alerta.status">
      <mat-icon aria-hidden="true">{{
        alerta.status === 'ESTOURADO' ? 'error' : 'warning'
      }}</mat-icon>
      <span class="texto" data-testid="aviso-orcamento-texto">{{ texto }}</span>
      <button
        type="button"
        matButton
        class="fechar"
        data-testid="btn-fechar-aviso-orcamento"
        (click)="ref.dismiss()"
      >
        Fechar
      </button>
    </div>
  `,
  styles: `
    .mat-mdc-snack-bar-container.aviso-orcamento-atencao {
      --mat-snack-bar-container-color: #d98a00;
      --mat-snack-bar-supporting-text-color: #1f1300;
      --mat-snack-bar-button-color: #1f1300;
      --mat-button-text-label-text-color: #1f1300;
    }

    .mat-mdc-snack-bar-container.aviso-orcamento-estourado {
      --mat-snack-bar-container-color: #c62828;
      --mat-snack-bar-supporting-text-color: #fff;
      --mat-snack-bar-button-color: #fff;
      --mat-button-text-label-text-color: #fff;
    }

    /* Celular: deixa a barra de navegação inferior (71 px) visível, com 8 px de folga. */
    @media (max-width: 600px) {
      .mat-mdc-snack-bar-container.aviso-orcamento-atencao,
      .mat-mdc-snack-bar-container.aviso-orcamento-estourado {
        margin-bottom: calc(79px + env(safe-area-inset-bottom, 0px));
        pointer-events: auto;
      }

      /* MG-172: o painel do overlay inclui a margem acima e cobre a barra inferior; só o aviso recebe toques. */
      .cdk-overlay-pane.mat-mdc-snack-bar-handset:has(
          .aviso-orcamento-atencao,
          .aviso-orcamento-estourado
        ) {
        pointer-events: none;
      }
    }

    .aviso-orcamento {
      display: flex;
      flex: 1;
      align-items: center;
      gap: 0.75rem;
      padding-block: 0.5rem;
      padding-inline-start: 1rem;
    }

    .aviso-orcamento .texto {
      flex: 1;
      min-inline-size: 0;
      overflow-wrap: anywhere;
    }
  `,
})
export class AvisoOrcamento {
  protected readonly alerta = inject<AlertaOrcamento>(MAT_SNACK_BAR_DATA);
  protected readonly ref = inject(MatSnackBarRef<AvisoOrcamento>);
  protected readonly texto = mensagemAvisoOrcamento(this.alerta);
}

/** Abre o snackbar do aviso de orçamento (T07, após salvar). */
export function abrirAvisoOrcamento(
  snackBar: MatSnackBar,
  alerta: AlertaOrcamento,
): MatSnackBarRef<AvisoOrcamento> {
  return snackBar.openFromComponent(AvisoOrcamento, {
    data: alerta,
    duration: DURACAO_AVISO_ORCAMENTO_MS,
    politeness: 'polite',
    panelClass:
      alerta.status === 'ESTOURADO' ? 'aviso-orcamento-estourado' : 'aviso-orcamento-atencao',
  });
}
