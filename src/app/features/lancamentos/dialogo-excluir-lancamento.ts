import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { Lancamento } from './lancamentos-service';

@Component({
  selector: 'app-dialogo-excluir-lancamento',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <div data-testid="dialogo-excluir-lancamento" role="alertdialog">
      <h2 mat-dialog-title>Excluir lançamento</h2>
      <mat-dialog-content>
        <p>
          Excluir o lançamento <strong>{{ dados.descricao }}</strong>? Esta ação não pode ser
          desfeita.
        </p>
        @if (dados.transferenciaId) {
          <p data-testid="aviso-exclusao-transferencia">
            Este lançamento é um lado de uma transferência: o outro lado também será excluído.
          </p>
        }
        @if (dados.parcelamento; as parcela) {
          <p data-testid="aviso-exclusao-parcela">
            Será excluída apenas a parcela {{ parcela.numero }}/{{ parcela.total }}.
          </p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button
          type="button"
          matButton
          data-testid="btn-cancelar-exclusao-lancamento"
          [mat-dialog-close]="false"
        >
          Cancelar
        </button>
        <button
          type="button"
          matButton="filled"
          data-testid="btn-confirmar-exclusao-lancamento"
          [mat-dialog-close]="true"
        >
          Excluir
        </button>
      </mat-dialog-actions>
    </div>
  `,
})
export class DialogoExcluirLancamento {
  protected readonly dados = inject<Lancamento>(MAT_DIALOG_DATA);
}
