import { Component, DestroyRef, ElementRef, afterNextRender, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { AuthService } from './auth-service';

@Component({
  selector: 'app-pagina-esqueci-senha',
  imports: [ReactiveFormsModule, RouterLink, MatButtonModule, MatCardModule, MatInputModule],
  templateUrl: './pagina-esqueci-senha.html',
  styleUrls: ['./pagina-cadastro.scss', './pagina-login.scss'],
})
export class PaginaEsqueciSenha {
  private readonly auth = inject(AuthService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  protected readonly form = inject(FormBuilder).nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
  });
  protected readonly enviando = signal(false);
  protected readonly linkSolicitado = signal(false);
  protected readonly falha = signal(false);

  constructor() {
    afterNextRender(() => this.host.nativeElement.querySelector('h1')?.focus());
  }

  protected enviar(): void {
    if (this.enviando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.host.nativeElement.querySelector('input')?.focus();
      return;
    }

    this.falha.set(false);
    this.linkSolicitado.set(false);
    this.enviando.set(true);
    this.auth
      .recuperarSenha(this.form.controls.email.value)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.enviando.set(false)),
      )
      .subscribe({
        next: ({ status }) => {
          this.linkSolicitado.set(status === 202);
          this.falha.set(status !== 202);
        },
        error: () => this.falha.set(true),
      });
  }
}
