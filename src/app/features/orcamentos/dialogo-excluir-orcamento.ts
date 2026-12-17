import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

@Component({
  selector: 'app-dialogo-excluir-orcamento',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <div data-testid="dialogo-excluir-orcamento" role="alertdialog">
      <h2 mat-dialog-title>Excluir orçamento</h2>
      <mat-dialog-content>
        <p>
          Excluir o orçamento de <strong>{{ dados.nome }}</strong> deste mês? Os lançamentos da
          categoria não são afetados.
        </p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button
          type="button"
          matButton
          data-testid="btn-cancelar-exclusao-orcamento"
          [mat-dialog-close]="false"
        >
          Cancelar
        </button>
        <button
          type="button"
          matButton="filled"
          data-testid="btn-confirmar-exclusao-orcamento"
          [mat-dialog-close]="true"
        >
          Excluir
        </button>
      </mat-dialog-actions>
    </div>
  `,
})
export class DialogoExcluirOrcamento {
  protected readonly dados = inject<{ nome: string }>(MAT_DIALOG_DATA);
}
