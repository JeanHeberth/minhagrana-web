import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';

@Component({
  selector: 'app-dialogo-excluir-categoria',
  imports: [MatButtonModule, MatDialogModule],
  template: `
    <div data-testid="dialogo-excluir-categoria" role="alertdialog">
      <h2 mat-dialog-title>Excluir categoria</h2>
      <mat-dialog-content>
        <p>
          Excluir a categoria <strong>{{ dados.nome }}</strong>? Esta ação não pode ser desfeita.
        </p>
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button
          type="button"
          matButton
          data-testid="btn-cancelar-exclusao-categoria"
          [mat-dialog-close]="false"
        >
          Cancelar
        </button>
        <button
          type="button"
          matButton="filled"
          data-testid="btn-confirmar-exclusao-categoria"
          [mat-dialog-close]="true"
        >
          Excluir
        </button>
      </mat-dialog-actions>
    </div>
  `,
})
export class DialogoExcluirCategoria {
  protected readonly dados = inject<{ nome: string }>(MAT_DIALOG_DATA);
}
