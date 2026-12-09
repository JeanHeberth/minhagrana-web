import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { ErrorStateMatcher } from '@angular/material/core';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize, map } from 'rxjs';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-pagina-redefinir-senha',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatInputModule],
  templateUrl: './pagina-redefinir-senha.html',
  styleUrls: ['./pagina-cadastro.scss', './pagina-login.scss'],
})
export class PaginaRedefinirSenha {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly token = toSignal(
    inject(ActivatedRoute).queryParamMap.pipe(
      map((parametros) => {
        const token = parametros.get('token');
        return token?.trim() && token.length <= 128 ? token : null;
      }),
    ),
  );
  protected readonly tokenRecusado = signal<string | null>(null);

  protected readonly form = inject(FormBuilder).nonNullable.group(
    {
      novaSenha: [
        '',
        [
          Validators.required,
          (controle: AbstractControl<string>) => {
            const senha = controle.value;
            const tamanho = [...senha].length;
            if (tamanho < 8 || tamanho > 64) return { tamanho: true };
            if (!/^(?=.*[a-zA-Z])(?=.*[0-9])[^\r\n\u0085\u2028\u2029]+$/.test(senha)) {
              return { pattern: true };
            }
            return new TextEncoder().encode(senha).length > 72 ? { bytes: true } : null;
          },
        ],
      ],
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
      !!controle?.touched && (controle.invalid || this.form.hasError('senhasDiferentes')),
  };
  protected readonly enviando = signal(false);
  protected readonly erro = signal('');

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector('h1')?.focus());
  }

  protected enviar(): void {
    const token = this.token();
    if (!token || this.tokenRecusado() === token || this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.nativeElement
        .querySelector<HTMLInputElement>(
          'input.ng-invalid, input[formControlName="confirmarSenha"]',
        )
        ?.focus();
      return;
    }

    this.erro.set('');
    this.enviando.set(true);
    this.auth
      .redefinirSenha(token, this.form.controls.novaSenha.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: ({ status }) => {
          if (status === 204) {
            void this.router.navigate(['/login'], {
              replaceUrl: true,
              info: { senhaRedefinida: true },
            });
          } else {
            this.erro.set('Não foi possível redefinir a senha. Tente novamente.');
          }
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 400 && erro.error?.detail === 'Link inválido ou expirado') {
            this.tokenRecusado.set(token);
            this.form.reset();
            afterNextRender(
              () =>
                this.host.nativeElement
                  .querySelector<HTMLElement>('[data-testid="aviso-link-invalido"]')
                  ?.focus(),
              { injector: this.injector },
            );
          } else {
            this.erro.set(
              erro.status === 400
                ? 'Revise os requisitos da nova senha e tente novamente.'
                : 'Não foi possível redefinir a senha. Tente novamente.',
            );
          }
        },
      });
  }
}
