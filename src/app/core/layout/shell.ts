import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { BreakpointObserver } from '@angular/cdk/layout';
import { Router, RouterOutlet } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../../features/auth/auth-service';
import { PerfilService } from '../../features/perfil/perfil-service';
import { MenuLateral } from './menu-lateral';
import { NavegacaoInferior } from './navegacao-inferior';

@Component({
  selector: 'app-shell',
  imports: [RouterOutlet, MenuLateral, NavegacaoInferior],
  template: `
    <div [class.desktop]="!celular()">
      @if (!celular()) {
        <app-menu-lateral
          [nome]="perfil.usuario()?.nome ?? null"
          [saindo]="saindo()"
          (sair)="sair()"
        />
      }
      <main class="conteudo" data-testid="shell-conteudo" [class.celular]="celular()">
        <router-outlet />
      </main>
      @if (celular()) {
        <app-navegacao-inferior [saindo]="saindo()" (sair)="sair()" />
      }
    </div>
  `,
  styleUrl: './shell.scss',
})
export class Shell {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly perfil = inject(PerfilService);
  protected readonly saindo = signal(false);

  constructor() {
    this.perfil.garantirCarregado();
  }

  protected sair(): void {
    if (this.saindo()) return;
    this.saindo.set(true);
    this.auth.sair().subscribe({
      next: () => this.voltarAoLogin(false),
      error: (erro: HttpErrorResponse) => this.voltarAoLogin(erro.status !== 401),
    });
  }

  private voltarAoLogin(falhaAoRevogar: boolean): void {
    void this.router.navigate(['/login'], { replaceUrl: true, info: { falhaAoRevogar } });
  }

  /** Até 600 px: navegação inferior; acima: menu lateral. */
  protected readonly celular = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 600px)')
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );
}
