import { Component, DestroyRef, Signal, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { Subscription, finalize } from 'rxjs';
import { formatarMoeda } from '../contas/moeda';
import { ContasService } from '../contas/contas-service';
import { ROTULO_STATUS, StatusOrcamento } from '../orcamentos/orcamentos-service';
import { Lancamento } from '../lancamentos/lancamentos-service';
import { Dashboard, DashboardService, DespesaPorCategoria } from './dashboard-service';

const MESES = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

/** Paleta da rosca (relatórios e dashboard): cada cor tem ao menos 3:1 sobre o branco (WCAG 1.4.11); testada em relatorios.spec.ts. */
export const CORES_ROSCA = [
  '#12805c',
  '#1a73e8',
  '#b26a00',
  '#8e24aa',
  '#d84315',
  '#00838f',
  '#6d4c41',
  '#546e7a',
];

const RAIO = 15.9155; // circunferência = 100, o dasharray vira percentual direto.

export interface Fatia {
  categoria: { id: string; nome: string };
  valor: number;
  percentual: number;
  cor: string;
  /** Posição do traço no círculo, em 0 a 100. */
  inicio: number;
}

/** Converte os percentuais da API em fatias da rosca, na ordem recebida. */
export function montarFatias(itens: readonly DespesaPorCategoria[]): Fatia[] {
  let acumulado = 0;
  return itens.map((item, i) => {
    const fatia: Fatia = {
      ...item,
      cor: CORES_ROSCA[i % CORES_ROSCA.length],
      inicio: acumulado,
    };
    acumulado += item.percentual;
    return fatia;
  });
}

const dois = (n: number) => String(n).padStart(2, '0');

@Component({
  selector: 'app-pagina-dashboard',
  imports: [MatButtonModule, MatIconModule, RouterLink],
  templateUrl: './pagina-dashboard.html',
  styleUrl: './pagina-dashboard.scss',
})
export class PaginaDashboard {
  private readonly api = inject(DashboardService);
  private readonly contasApi = inject(ContasService);
  private readonly destroyRef = inject(DestroyRef);
  private consulta?: Subscription;

  private readonly hoje = new Date();
  protected readonly ano = signal(this.hoje.getFullYear());
  /** Mês de 0 a 11. */
  protected readonly mes = signal(this.hoje.getMonth());
  protected readonly rotuloMes = computed(() => `${MESES[this.mes()]} ${this.ano()}`);
  protected readonly mesApi = computed(() => `${this.ano()}-${dois(this.mes() + 1)}`);

  protected readonly dados = signal<Dashboard | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);
  /** Null enquanto a lista de contas não chegou. */
  protected readonly semContas = signal<boolean | null>(null);

  protected readonly fatias: Signal<Fatia[]> = computed(() =>
    montarFatias(this.dados()?.despesasPorCategoria ?? []),
  );
  /** Tamanho do maior valor (com R$ e sinal) dos quatro cards; o CSS usa para a fonte caber sem quebrar. */
  protected readonly caracteresResumo = computed(() => {
    const d = this.dados();
    if (!d) return 0;
    return Math.max(
      ...[d.saldoTotal, d.receitas, d.despesas, d.resultado].map((v) => this.moeda(v).length),
    );
  });
  protected readonly raio = RAIO;
  protected readonly semMovimento = computed(() => {
    const d = this.dados();
    return !!d && d.despesasPorCategoria.length === 0 && d.ultimosLancamentos.length === 0;
  });

  constructor() {
    this.contasApi
      .listar(false)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (contas) => this.semContas.set(contas.length === 0),
        // Sem a lista de contas o convite de cadastro só deixa de aparecer.
        error: () => this.semContas.set(null),
      });
    this.carregar();
  }

  protected moeda(valor: number): string {
    return formatarMoeda(valor);
  }

  protected rotuloStatus(status: StatusOrcamento): string {
    return ROTULO_STATUS[status];
  }

  protected percentualTexto(percentual: number): string {
    return `${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;
  }

  /** Legenda da rosca: percentual inteiro (Figma T05); o arredondamento é só de exibição. */
  protected percentualInteiro(percentual: number): string {
    return `${percentual.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}%`;
  }

  protected larguraBarra(percentual: number): number {
    return Math.min(Math.max(percentual, 0), 100);
  }

  /** Subtítulo do último lançamento: categoria e conta (a categoria falta em transferências). */
  protected subtitulo(l: Lancamento): string {
    return [l.categoria?.nome, l.conta.nome].filter(Boolean).join(' · ');
  }

  protected dataCurta(data: string): string {
    const [, m, d] = data.split('-').map(Number);
    return `${dois(d)}/${dois(m)}`;
  }

  protected carregar(): void {
    // Evita que a resposta de um mês anterior sobrescreva o atual.
    this.consulta?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(false);
    this.consulta = this.api
      .obter(this.mesApi())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (dados) => this.dados.set(dados),
        error: () => this.erro.set(true),
      });
  }

  protected mudarMes(delta: number): void {
    const data = new Date(this.ano(), this.mes() + delta, 1);
    this.ano.set(data.getFullYear());
    this.mes.set(data.getMonth());
    this.dados.set(null);
    this.carregar();
  }
}
