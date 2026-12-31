import { HttpErrorResponse } from '@angular/common/http';
import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  DestroyRef,
  Signal,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { Subscription, finalize, from, map, of, switchMap } from 'rxjs';
import { formatarMoeda } from '../contas/moeda';
import { CORES_ROSCA } from '../dashboard/pagina-dashboard';
import { DATA_MINIMA, dataMaxima } from '../lancamentos/dialogo-lancamento';
import { EXPORTADOR_CSV, baixarArquivo } from './baixar-arquivo';
import { ExportacaoRestaurada, Restaurada, guardarPeriodo } from './exportacao-restaurada';
import {
  ItemRelatorioCategoria,
  MesEvolucao,
  RelatoriosService,
  RelatorioCategorias,
  RelatorioEvolucao,
  TipoRelatorio,
} from './relatorios-service';

const MENSAGENS_EXPORTACAO: Record<string, string> = {
  salvo: 'Arquivo CSV salvo.',
  compartilhado: 'Arquivo CSV compartilhado.',
  cancelado: 'Exportação cancelada.',
};
const ERRO_EXPORTACAO = 'Não foi possível exportar o arquivo. Tente novamente.';

const RAIO = 15.9155; // circunferência = 100, o dasharray vira percentual direto.

export interface Fatia extends ItemRelatorioCategoria {
  cor: string;
  /** Posição do traço no círculo, em 0 a 100. */
  inicio: number;
}

export interface BarraMes {
  mes: string;
  rotulo: string;
  /** Altura da barra em % da área do gráfico (0 a 100). */
  receitas: number;
  despesas: number;
}

/** Converte os itens da API em fatias da rosca, na ordem recebida. */
export function montarFatias(itens: readonly ItemRelatorioCategoria[]): Fatia[] {
  let acumulado = 0;
  return itens.map((item, i) => {
    const fatia: Fatia = { ...item, cor: CORES_ROSCA[i % CORES_ROSCA.length], inicio: acumulado };
    acumulado += item.percentual;
    return fatia;
  });
}

/** Dimensiona as barras de receitas e despesas de cada mês numa escala comum, em %. */
export function montarBarras(meses: readonly MesEvolucao[]): BarraMes[] {
  const maximo = Math.max(0, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  const medida = (valor: number) => (maximo > 0 ? (valor / maximo) * 100 : 0);
  return meses.map((m) => ({
    mes: m.mes,
    rotulo: rotuloMes(m.mes),
    receitas: medida(m.receitas),
    despesas: medida(m.despesas),
  }));
}

const MESES_ABREVIADOS = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

/** "2026-12" vira "Dez". */
export function rotuloMes(mes: string): string {
  return MESES_ABREVIADOS[Number(mes.split('-')[1]) - 1];
}

/** 35.36 vira "35,4%" (uma casa decimal, pt-BR). */
export function percentualTexto(percentual: number): string {
  return `${percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;
}

const brData = (d: string) => d.split('-').reverse().join('/');
const dois = (n: number) => String(n).padStart(2, '0');
const iso = (d: Date) => `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;

@Component({
  selector: 'app-pagina-relatorios',
  imports: [MatButtonModule, MatButtonToggleModule],
  templateUrl: './pagina-relatorios.html',
  styleUrl: './pagina-relatorios.scss',
})
export class PaginaRelatorios {
  private readonly api = inject(RelatoriosService);
  private readonly exportadorCsv = inject(EXPORTADOR_CSV);
  private readonly destroyRef = inject(DestroyRef);
  private readonly restaurada = inject(ExportacaoRestaurada);
  private consultaCategorias?: Subscription;
  private consultaEvolucao?: Subscription;

  protected readonly minData = DATA_MINIMA;
  protected readonly maxData = dataMaxima();
  protected readonly raio = RAIO;

  /** Até 600 px (mesmo corte da navegação inferior): a tabela por categoria usa "Valor · %". */
  protected readonly celular = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 600px)')
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );

  // Padrão do contrato: mês atual inteiro.
  protected readonly inicio = signal(
    iso(new Date(new Date().getFullYear(), new Date().getMonth(), 1)),
  );
  protected readonly fim = signal(
    iso(new Date(new Date().getFullYear(), new Date().getMonth() + 1, 0)),
  );
  protected readonly tipo = signal<TipoRelatorio>('DESPESA');
  protected readonly meses = signal<6 | 12>(6);

  protected readonly erroPeriodo: Signal<string> = computed(() =>
    this.validarPeriodo(this.inicio(), this.fim()),
  );

  protected readonly categorias = signal<RelatorioCategorias | null>(null);
  protected readonly carregandoCategorias = signal(true);
  protected readonly erroCategorias = signal(false);

  protected readonly evolucao = signal<RelatorioEvolucao | null>(null);
  protected readonly carregandoEvolucao = signal(true);
  protected readonly erroEvolucao = signal(false);

  protected readonly exportando = signal(false);
  protected readonly erroExportacao = signal('');
  protected readonly retornoExportacao = signal('');

  protected readonly fatias = computed(() => montarFatias(this.categorias()?.itens ?? []));
  protected readonly barras = computed(() => montarBarras(this.evolucao()?.meses ?? []));
  protected readonly evolucaoVazia = computed(() => {
    const e = this.evolucao();
    return !!e && e.meses.every((m) => m.receitas === 0 && m.despesas === 0);
  });

  constructor() {
    this.carregarCategorias();
    this.carregarEvolucao();
    // O retorno restaurado pode chegar com a tela já aberta (gravação demorada).
    effect(() => {
      const pendente = this.restaurada.pendente();
      if (pendente) untracked(() => this.mostrarRestaurada(pendente));
    });
  }

  private mostrarRestaurada({ resultado, periodo }: Restaurada): void {
    this.restaurada.consumir();
    if (periodo) {
      this.inicio.set(periodo.inicio);
      this.fim.set(periodo.fim);
      this.carregarCategorias();
    }
    this.retornoExportacao.set(resultado ? MENSAGENS_EXPORTACAO[resultado] : '');
    this.erroExportacao.set(resultado ? '' : ERRO_EXPORTACAO);
  }

  protected moeda(valor: number): string {
    return formatarMoeda(valor);
  }

  protected readonly percentualTexto = percentualTexto;

  protected rotuloTipo(): string {
    return this.tipo() === 'DESPESA' ? 'despesas' : 'receitas';
  }

  private validarPeriodo(inicio: string, fim: string): string {
    if (!inicio || !fim) return 'Informe a data inicial e a final.';
    if (
      inicio < this.minData ||
      fim < this.minData ||
      inicio > this.maxData ||
      fim > this.maxData
    ) {
      return `As datas devem estar entre ${brData(this.minData)} e ${brData(this.maxData)}.`;
    }
    if (fim < inicio) return 'A data final não pode ser anterior à inicial.';
    return '';
  }

  protected alterarData(campo: 'inicio' | 'fim', evento: Event): void {
    const valor = (evento.target as HTMLInputElement).value;
    (campo === 'inicio' ? this.inicio : this.fim).set(valor);
    this.erroExportacao.set('');
    this.retornoExportacao.set('');
    if (!this.erroPeriodo()) this.carregarCategorias();
  }

  protected trocarTipo(tipo: TipoRelatorio): void {
    this.tipo.set(tipo);
    if (!this.erroPeriodo()) this.carregarCategorias();
  }

  protected trocarMeses(meses: 6 | 12): void {
    this.meses.set(meses);
    this.carregarEvolucao();
  }

  protected carregarCategorias(): void {
    if (this.erroPeriodo()) return;
    // Evita que a resposta de um período anterior sobrescreva o atual.
    this.consultaCategorias?.unsubscribe();
    this.carregandoCategorias.set(true);
    this.erroCategorias.set(false);
    this.consultaCategorias = this.api
      .categorias(this.inicio(), this.fim(), this.tipo())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregandoCategorias.set(false)),
      )
      .subscribe({
        next: (dados) => this.categorias.set(dados),
        error: () => this.erroCategorias.set(true),
      });
  }

  protected carregarEvolucao(): void {
    this.consultaEvolucao?.unsubscribe();
    this.carregandoEvolucao.set(true);
    this.erroEvolucao.set(false);
    this.consultaEvolucao = this.api
      .evolucao(this.meses())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregandoEvolucao.set(false)),
      )
      .subscribe({
        next: (dados) => this.evolucao.set(dados),
        error: () => this.erroEvolucao.set(true),
      });
  }

  protected exportar(): void {
    if (this.erroPeriodo() || this.exportando()) return;
    this.exportando.set(true);
    this.erroExportacao.set('');
    this.retornoExportacao.set('');
    guardarPeriodo({ inicio: this.inicio(), fim: this.fim() });
    this.api
      .exportarCsv(this.inicio(), this.fim())
      .pipe(
        switchMap(({ blob, nome }) => {
          const resultado = baixarArquivo(blob, nome, this.exportadorCsv);
          return typeof resultado === 'string' ? of(resultado) : from(resultado);
        }),
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.exportando.set(false)),
      )
      .subscribe({
        next: (resultado) => this.retornoExportacao.set(MENSAGENS_EXPORTACAO[resultado] ?? ''),
        error: (e: unknown) =>
          this.erroExportacao.set(
            e instanceof HttpErrorResponse && e.status === 400
              ? 'Período inválido para exportar. Confira as datas.'
              : ERRO_EXPORTACAO,
          ),
      });
  }
}
