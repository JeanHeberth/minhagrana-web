import { BreakpointObserver } from '@angular/cdk/layout';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { abrirDialogoLancamento } from './dialogo-lancamento';
import { Lancamento } from './lancamentos-service';

@Component({
  selector: 'app-pagina-lancamentos',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <section data-testid="pagina-lancamentos">
      <h1>Lançamentos</h1>
      <button
        type="button"
        matButton="filled"
        data-testid="btn-novo-lancamento-pagina"
        (click)="novo()"
      >
        <mat-icon aria-hidden="true">add</mat-icon>
        Novo lançamento
      </button>
      @if (ultimo(); as lancamento) {
        <p role="status" data-testid="lancamento-registrado">
          Lançamento “{{ lancamento.descricao }}” registrado.
        </p>
      }
      <p>Em construção.</p>
    </section>
  `,
})
export class PaginaLancamentos {
  private readonly dialog = inject(MatDialog);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);

  /** Último lançamento criado; o `alertaOrcamento` dele é exibido pelo FE-14. */
  readonly ultimo = signal<Lancamento | null>(null);

  protected novo(): void {
    abrirDialogoLancamento(this.dialog, this.breakpoints)
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lancamento) => {
        if (lancamento) this.ultimo.set(lancamento);
      });
  }
}
