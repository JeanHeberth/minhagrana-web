import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroupDirective,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatDialog } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from '../auth/auth-service';
import { DialogoExcluirConta } from './dialogo-excluir-conta';
import { PerfilService } from './perfil-service';

function validarNovaSenha(controle: AbstractControl<string>) {
  const senha = controle.value;
  if (!senha) return null;
  const tamanho = [...senha].length;
  if (tamanho < 8 || tamanho > 64) return { tamanho: true };
  if (!/^(?=.*[a-zA-Z])(?=.*[0-9])[^\r\n\u0085\u2028\u2029]+$/.test(senha))
    return { pattern: true };
  return new TextEncoder().encode(senha).length > 72 ? { bytes: true } : null;
}

@Component({
  selector: 'app-pagina-perfil',
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatInputModule],
  templateUrl: './pagina-perfil.html',
  styleUrl: './pagina-perfil.scss',
})
export class PaginaPerfil {
  protected readonly perfil = inject(PerfilService);
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  protected readonly formNome = this.fb.group({
    nome: [
      '',
      [
        Validators.required,
        (c: AbstractControl<string>) => (c.value.trim().length < 2 ? { minimo: true } : null),
      ],
    ],
  });
  protected readonly formSenha = this.fb.group(
    {
      senhaAtual: ['', Validators.required],
      novaSenha: ['', [Validators.required, validarNovaSenha]],
      confirmarSenha: ['', Validators.required],
    },
    {
      validators: (grupo) => {
        const { novaSenha, confirmarSenha } = grupo.value;
        return confirmarSenha && novaSenha !== confirmarSenha ? { senhasDiferentes: true } : null;
      },
    },
  );
  protected readonly estadoConfirmacao: ErrorStateMatcher = {
    isErrorState: (controle) =>
      !!controle?.touched && (controle.invalid || this.formSenha.hasError('senhasDiferentes')),
  };
  protected readonly salvandoNome = signal(false);
  protected readonly erroNome = signal('');
  protected readonly sucessoNome = signal(false);
  protected readonly trocandoSenha = signal(false);
  protected readonly erroSenha = signal('');
  protected readonly sucessoSenha = signal(false);

  constructor() {
    this.perfil.garantirCarregado();
    let preenchido = false;
    effect(() => {
      const usuario = this.perfil.usuario();
      if (usuario && !preenchido) {
        preenchido = true;
        this.formNome.controls.nome.setValue(usuario.nome);
      }
    });
  }

  protected salvarNome(): void {
    if (this.salvandoNome()) return;
    if (this.formNome.invalid) {
      this.formNome.markAllAsTouched();
      return;
    }
    this.erroNome.set('');
    this.sucessoNome.set(false);
    this.salvandoNome.set(true);
    this.perfil
      .atualizarNome(this.formNome.controls.nome.value.trim())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvandoNome.set(false)),
      )
      .subscribe({
        next: (usuario) => {
          this.formNome.controls.nome.setValue(usuario.nome);
          this.sucessoNome.set(true);
        },
        error: (erro: HttpErrorResponse) =>
          this.erroNome.set(
            erro.status === 400
              ? 'Nome inválido. Use de 2 a 100 caracteres.'
              : 'Não foi possível salvar o nome. Tente novamente.',
          ),
      });
  }

  protected trocarSenha(formulario: FormGroupDirective): void {
    if (this.trocandoSenha()) return;
    if (this.formSenha.invalid) {
      this.formSenha.markAllAsTouched();
      return;
    }
    this.erroSenha.set('');
    this.sucessoSenha.set(false);
    this.trocandoSenha.set(true);
    const { senhaAtual, novaSenha } = this.formSenha.getRawValue();
    this.perfil
      .trocarSenha(senhaAtual, novaSenha)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.trocandoSenha.set(false)),
      )
      .subscribe({
        next: (resposta) => {
          // Após o MG-101 a API devolve um novo par de tokens e a sessão atual continua.
          if (resposta?.accessToken) this.auth.atualizarToken(resposta.accessToken);
          formulario.resetForm();
          this.sucessoSenha.set(true);
        },
        error: (erro: HttpErrorResponse) =>
          this.erroSenha.set(
            erro.status === 400
              ? erro.error?.detail === 'Senha atual incorreta.'
                ? 'Senha atual incorreta.'
                : 'Revise os requisitos da nova senha e a senha atual.'
              : 'Não foi possível trocar a senha. Tente novamente.',
          ),
      });
  }

  protected excluirConta(): void {
    this.dialog
      .open<DialogoExcluirConta, void, boolean>(DialogoExcluirConta, {
        autoFocus: 'input',
        restoreFocus: true,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((excluida) => {
        if (!excluida) return;
        this.auth.descartarSessao();
        void this.router.navigate(['/login'], { replaceUrl: true, info: { contaExcluida: true } });
      });
  }
}
