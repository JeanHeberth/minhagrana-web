import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-pagina-login',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatInputModule],
  templateUrl: './pagina-login.html',
  styleUrls: ['./pagina-cadastro.scss', './pagina-login.scss'],
})
export class PaginaLogin {
  private readonly router = inject(Router);
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  private readonly info = this.router.currentNavigation()?.extras.info as
    | {
        cadastroConcluido?: boolean;
        senhaRedefinida?: boolean;
        falhaAoRevogar?: boolean;
        contaExcluida?: boolean;
      }
    | undefined;
  protected readonly avisoSucesso = this.info?.contaExcluida
    ? {
        id: 'aviso-conta-excluida',
        mensagem: 'Conta excluída com sucesso. Seus dados foram removidos.',
      }
    : this.info?.senhaRedefinida
      ? {
          id: 'aviso-redefinicao-sucesso',
          mensagem: 'Senha redefinida com sucesso. Entre com sua nova senha.',
        }
      : this.info?.cadastroConcluido
        ? {
            id: 'aviso-cadastro-sucesso',
            mensagem: 'Conta criada com sucesso. Faça login para continuar.',
          }
        : null;
  protected readonly falhaAoRevogar = this.info?.falhaAoRevogar === true;
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    senha: ['', Validators.required],
  });
  protected readonly senhaVisivel = signal(false);
  protected readonly enviando = signal(false);
  protected readonly erroGeral = signal('');

  constructor() {
    afterNextRender(() => {
      const seletor = this.info?.senhaRedefinida
        ? '[data-testid="aviso-redefinicao-sucesso"]'
        : 'h1';
      this.host.nativeElement.querySelector<HTMLElement>(seletor)?.focus();
    });
  }

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.nativeElement.querySelector<HTMLInputElement>('input.ng-invalid')?.focus();
      return;
    }

    this.erroGeral.set('');
    this.enviando.set(true);
    this.auth
      .entrar(this.form.getRawValue())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: () => void this.router.navigate(['/'], { replaceUrl: true }),
        error: (erro: HttpErrorResponse) => this.exibirErro(erro),
      });
  }

  private exibirErro(erro: HttpErrorResponse): void {
    switch (erro.status) {
      case 401:
        this.erroGeral.set('E-mail ou senha inválidos.');
        break;
      case 429: {
        const segundos = Number(erro.headers.get('Retry-After'));
        const espera =
          Number.isSafeInteger(segundos) && segundos > 0 ? `${segundos} s` : '15 minutos';
        this.erroGeral.set(`Muitas tentativas. Aguarde ${espera} e tente novamente.`);
        break;
      }
      default:
        this.erroGeral.set('Não foi possível entrar. Tente novamente.');
    }
  }
}
