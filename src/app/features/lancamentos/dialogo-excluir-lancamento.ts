import { Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule } from '@angular/material/dialog';
import { MatRadioModule } from '@angular/material/radio';
import { EscopoExclusao, Lancamento } from './lancamentos-service';

/** Confirmação da exclusão; fecha com o escopo escolhido (ESTA fora de parcela) ou `false` ao cancelar. */
@Component({
  selector: 'app-dialogo-excluir-lancamento',
  imports: [MatButtonModule, MatDialogModule, MatRadioModule],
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
            Esta é a parcela {{ parcela.numero }}/{{ parcela.total }}. O que excluir?
          </p>
          <mat-radio-group
            aria-label="O que excluir"
            data-testid="grupo-escopo-exclusao"
            [value]="escopo()"
            (change)="escopo.set($event.value)"
          >
            <mat-radio-button value="ESTA" data-testid="radio-escopo-esta">
              Só esta parcela
            </mat-radio-button>
            <mat-radio-button value="FUTURAS" data-testid="radio-escopo-futuras">
              Esta e as futuras
            </mat-radio-button>
            <mat-radio-button value="TODAS" data-testid="radio-escopo-todas">
              Todas as parcelas
            </mat-radio-button>
          </mat-radio-group>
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
          [mat-dialog-close]="escopo()"
        >
          Excluir
        </button>
      </mat-dialog-actions>
    </div>
  `,
  styles: `
    mat-radio-group {
      display: flex;
      flex-direction: column;
    }
  `,
})
export class DialogoExcluirLancamento {
  protected readonly dados = inject<Lancamento>(MAT_DIALOG_DATA);
  protected readonly escopo = signal<EscopoExclusao>('ESTA');
}
