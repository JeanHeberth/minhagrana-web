import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { finalize } from 'rxjs';
import { PerfilService } from './perfil-service';

@Component({
  selector: 'app-dialogo-excluir-conta',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatInputModule],
  template: `
    <div data-testid="dialogo-excluir-conta" role="alertdialog">
      <h2 mat-dialog-title>Excluir conta</h2>
      <form [formGroup]="form" (ngSubmit)="confirmar()" novalidate>
        <mat-dialog-content>
          <p id="aviso-exclusao">
            Esta ação apaga todos os seus dados e não pode ser desfeita. Digite sua senha para
            confirmar.
          </p>
          <mat-form-field appearance="outline">
            <mat-label>Senha</mat-label>
            <input
              matInput
              type="password"
              formControlName="senha"
              autocomplete="current-password"
              aria-describedby="aviso-exclusao"
              data-testid="input-senha-exclusao"
              cdkFocusInitial
              required
            />
            <mat-error>Informe a senha.</mat-error>
          </mat-form-field>
          @if (erro()) {
            <p class="erro" role="alert" data-testid="erro-exclusao">{{ erro() }}</p>
          }
        </mat-dialog-content>
        <mat-dialog-actions align="end">
          <button
            type="button"
            matButton
            data-testid="btn-cancelar-exclusao"
            [disabled]="enviando()"
            (click)="ref.close(false)"
          >
            Cancelar
          </button>
          <button
            type="submit"
            matButton="filled"
            class="perigo"
            data-testid="btn-confirmar-exclusao"
            [disabled]="enviando()"
          >
            {{ enviando() ? 'Excluindo…' : 'Excluir conta' }}
          </button>
        </mat-dialog-actions>
      </form>
    </div>
  `,
  styles: `
    mat-form-field {
      inline-size: 100%;
      margin-block-start: 1rem;
    }
    .erro {
      color: var(--mat-sys-error);
    }
    .perigo {
      --mat-button-filled-container-color: var(--mat-sys-error);
      --mat-button-filled-label-text-color: var(--mat-sys-on-error);
    }
  `,
})
export class DialogoExcluirConta {
  protected readonly ref = inject<MatDialogRef<DialogoExcluirConta, boolean>>(MatDialogRef);
  private readonly perfil = inject(PerfilService);
  private readonly destroyRef = inject(DestroyRef);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    senha: ['', Validators.required],
  });
  protected readonly enviando = signal(false);
  protected readonly erro = signal('');

  protected confirmar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.erro.set('');
    this.enviando.set(true);
    this.perfil
      .excluirConta(this.form.controls.senha.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: () => this.ref.close(true),
        error: (erro: HttpErrorResponse) =>
          this.erro.set(
            erro.status === 400
              ? 'Senha incorreta. Confira e tente novamente.'
              : 'Não foi possível excluir a conta. Tente novamente.',
          ),
      });
  }
}
