import { Component, DestroyRef, effect, inject, signal } from '@angular/core';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { AuthService } from '../../features/auth/auth-service';

/** Só aparece se a restauração passar deste tempo (evita flash em restaurações rápidas). */
export const ATRASO_INDICADOR_MS = 200;
/** Depois de exibido, fica visível pelo menos este tempo (evita piscar). */
export const PERMANENCIA_MINIMA_MS = 300;

/** Indicador de carregamento mostrado enquanto a sessão é restaurada (MG-193). */
@Component({
  selector: 'app-indicador-restauracao',
  imports: [MatProgressSpinnerModule],
  template: `
    @if (visivel()) {
      <div class="indicador" role="status" data-testid="indicador-restauracao">
        <img
          class="logo"
          src="assets/logo-minha-grana.svg"
          alt="Minha Grana"
          width="153"
          height="32"
          data-testid="indicador-logo"
        />
        <mat-progress-spinner
          class="spinner"
          mode="indeterminate"
          [diameter]="40"
          aria-hidden="true"
        />
        <span class="texto">Carregando…</span>
      </div>
    }
  `,
  styles: `
    .indicador {
      position: fixed;
      inset: 0;
      box-sizing: border-box;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 16px;
      padding: env(safe-area-inset-top, 0px) env(safe-area-inset-right, 0px)
        env(safe-area-inset-bottom, 0px) env(safe-area-inset-left, 0px);
      background: #f5f8f6;
      color: #0b3d2e;
      font-family: Inter, var(--mat-sys-body-large-font, sans-serif);
      z-index: 1000;
    }
    .spinner {
      --mat-progress-spinner-active-indicator-color: #12805c;
    }
    .logo {
      display: block;
      margin-bottom: 8px;
    }
    .texto {
      font-size: 16px;
    }
  `,
})
export class IndicadorRestauracao {
  private readonly auth = inject(AuthService);
  protected readonly visivel = signal(false);
  private aparecerEm = 0;
  private temporizador?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.temporizador));
    effect(() => {
      const restaurando = this.auth.restaurando();
      clearTimeout(this.temporizador);
      if (restaurando) {
        if (this.visivel()) return;
        this.temporizador = setTimeout(() => {
          this.aparecerEm = Date.now();
          this.visivel.set(true);
        }, ATRASO_INDICADOR_MS);
      } else if (this.visivel()) {
        const restante = Math.max(0, PERMANENCIA_MINIMA_MS - (Date.now() - this.aparecerEm));
        this.temporizador = setTimeout(() => this.visivel.set(false), restante);
      }
    });
  }
}
