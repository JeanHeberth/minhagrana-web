import { BreakpointObserver } from '@angular/cdk/layout';
import {
  Component,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatInputModule } from '@angular/material/input';
import { ActivatedRoute, Router } from '@angular/router';
import { Subject, Subscription, debounceTime, finalize, map } from 'rxjs';
import { CategoriasService, Categoria } from '../categorias/categorias-service';
import { formatarMoeda } from '../contas/moeda';
import { Conta, ContasService } from '../contas/contas-service';
import { HttpErrorResponse } from '@angular/common/http';
import { abrirDialogoTransferencia } from '../transferencias/dialogo-transferencia';
import { abrirDialogoLancamento } from './dialogo-lancamento';
import { abrirAvisoOrcamento } from './aviso-orcamento';
import { DialogoExcluirLancamento } from './dialogo-excluir-lancamento';
import {
  EscopoExclusao,
  Lancamento,
  LancamentosService,
  PaginaDeLancamentos,
  TipoLancamento,
} from './lancamentos-service';

const TAMANHO_PAGINA = 20;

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

const formatoDia = new Intl.DateTimeFormat('pt-BR', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
});

const dois = (n: number) => String(n).padStart(2, '0');

interface GrupoDia {
  data: string;
  rotulo: string;
  itens: Lancamento[];
}

type Situacao = '' | 'PAGO' | 'PENDENTE';

@Component({
  selector: 'app-pagina-lancamentos',
  imports: [MatButtonModule, MatIconModule, MatInputModule, MatMenuModule],
  templateUrl: './pagina-lancamentos.html',
  styleUrl: './pagina-lancamentos.scss',
})
export class PaginaLancamentos {
  private readonly dialog = inject(MatDialog);
  private readonly snackBar = inject(MatSnackBar);
  private readonly breakpoints = inject(BreakpointObserver);
  private readonly destroyRef = inject(DestroyRef);
  private readonly api = inject(LancamentosService);
  private readonly rota = inject(ActivatedRoute);
  private readonly roteador = inject(Router);
  private readonly campoBusca = viewChild<ElementRef<HTMLInputElement>>('campoBusca');
  private listagem?: Subscription;
  private readonly buscaDigitada = new Subject<string>();

  /** Mesmo ponto de quebra do shell: no celular os filtros ficam recolhidos. */
  protected readonly celular = toSignal(
    this.breakpoints.observe('(max-width: 600px)').pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );

  /** Último lançamento criado; o `alertaOrcamento` dele vira o snackbar do FE-14. */
  readonly ultimo = signal<Lancamento | null>(null);
  readonly transferida = signal(false);
  /** Resultado de editar ou excluir, anunciado como status. */
  protected readonly aviso = signal('');
  protected readonly avisoErro = signal('');
  /** Ids com o pagamento em andamento: o botão fica desabilitado para evitar duplo envio. */
  protected readonly pagando = signal<ReadonlySet<string>>(new Set());

  protected readonly hoje = new Date();
  protected readonly ano = signal(this.hoje.getFullYear());
  /** Mês de 0 a 11. */
  protected readonly mes = signal(this.hoje.getMonth());
  protected readonly rotuloMes = computed(() => `${MESES[this.mes()]} ${this.ano()}`);

  /** Rótulo curto do chip de mês no celular, ex.: "Jan 2027". */
  protected readonly rotuloMesCurto = computed(
    () => `${MESES[this.mes()].slice(0, 3)} ${this.ano()}`,
  );

  protected readonly contaId = signal('');
  protected readonly categoriaId = signal('');
  protected readonly tipo = signal<TipoLancamento | ''>('');
  protected readonly situacao = signal<Situacao>('');
  protected readonly busca = signal('');
  protected readonly pagina = signal(0);
  protected readonly filtrosAbertos = signal(false);

  protected readonly contas = signal<Conta[]>([]);
  protected readonly categorias = signal<Categoria[]>([]);

  protected readonly dados = signal<PaginaDeLancamentos | null>(null);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);

  protected readonly filtrosAtivos = computed(
    () =>
      [this.contaId(), this.categoriaId(), this.tipo(), this.situacao(), this.busca()].filter(
        Boolean,
      ).length,
  );

  protected readonly grupos = computed<GrupoDia[]>(() => {
    const grupos: GrupoDia[] = [];
    for (const item of this.dados()?.content ?? []) {
      const ultimo = grupos[grupos.length - 1];
      if (ultimo?.data === item.data) {
        ultimo.itens.push(item);
      } else {
        grupos.push({ data: item.data, rotulo: this.rotuloDia(item.data), itens: [item] });
      }
    }
    return grupos;
  });

  protected readonly resumoPagina = computed(() => {
    const d = this.dados();
    if (!d || d.totalElements === 0) return '';
    const inicio = d.page * d.size + 1;
    const fim = Math.min(inicio + d.content.length - 1, d.totalElements);
    return `Mostrando ${inicio}–${fim} de ${d.totalElements} lançamentos`;
  });

  protected readonly numerosPagina = computed(() => {
    const total = this.dados()?.totalPages ?? 0;
    const atual = this.pagina();
    const ini = Math.max(0, Math.min(atual - 2, total - 5));
    const fim = Math.min(total, ini + 5);
    return Array.from({ length: fim - ini }, (_, i) => ini + i);
  });

  protected readonly formatarMoeda = formatarMoeda;

  constructor() {
    this.buscaDigitada
      .pipe(debounceTime(300), takeUntilDestroyed())
      .subscribe((texto) => this.aplicar(() => this.busca.set(texto.trim())));
    inject(ContasService)
      .listar(false)
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (contas) => this.contas.set(contas), error: () => undefined });
    inject(CategoriasService)
      .listar(false)
      .pipe(takeUntilDestroyed())
      .subscribe({ next: (c) => this.categorias.set(c), error: () => undefined });
    this.carregar();
    // O componente é reaproveitado na mesma rota: reage a cada mudança do parâmetro, não só à criação.
    this.rota.queryParamMap
      .pipe(takeUntilDestroyed())
      .subscribe((params) => this.abrirNovoPorParametro(params.get('novo')));
  }

  /** O botão + do layout leva a `/lancamentos?novo=1`: abre o T07 e retira o parâmetro da URL. */
  private abrirNovoPorParametro(novo: string | null): void {
    if (novo !== '1') return;
    void this.roteador.navigate([], {
      relativeTo: this.rota,
      queryParams: { novo: null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });
    this.novo();
  }

  protected carregar(): void {
    // Evita que a resposta de uma consulta anterior sobrescreva a atual.
    this.listagem?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(false);
    const ano = this.ano();
    const mes = this.mes();
    const ultimoDia = new Date(ano, mes + 1, 0).getDate();
    const situacao = this.situacao();
    this.listagem = this.api
      .listar({
        inicio: `${ano}-${dois(mes + 1)}-01`,
        fim: `${ano}-${dois(mes + 1)}-${dois(ultimoDia)}`,
        ...(this.contaId() ? { contaId: this.contaId() } : {}),
        ...(this.categoriaId() ? { categoriaId: this.categoriaId() } : {}),
        ...(this.tipo() ? { tipo: this.tipo() as TipoLancamento } : {}),
        ...(situacao ? { pago: situacao === 'PAGO' } : {}),
        ...(this.busca() ? { busca: this.busca() } : {}),
        page: this.pagina(),
        size: TAMANHO_PAGINA,
      })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (dados) => this.dados.set(dados),
        error: () => this.erro.set(true),
      });
  }

  /** Mudar mês ou filtro volta à primeira página e limpa o erro de uma ação anterior (MG-159). */
  private aplicar(mudanca: () => void): void {
    mudanca();
    this.avisoErro.set('');
    this.pagina.set(0);
    this.carregar();
  }

  protected mudarMes(delta: number): void {
    this.aplicar(() => {
      const data = new Date(this.ano(), this.mes() + delta, 1);
      this.ano.set(data.getFullYear());
      this.mes.set(data.getMonth());
      this.dados.set(null);
    });
  }

  /** Opção "Mês atual" do chip no celular: reaproveita mudarMes com a distância até hoje. */
  protected irParaMesAtual(): void {
    const hoje = new Date();
    const delta = (hoje.getFullYear() - this.ano()) * 12 + hoje.getMonth() - this.mes();
    if (delta !== 0) this.mudarMes(delta);
  }

  protected escolherConta(valor: string): void {
    this.aplicar(() => this.contaId.set(valor));
  }

  protected escolherCategoria(valor: string): void {
    this.aplicar(() => this.categoriaId.set(valor));
  }

  protected escolherTipo(valor: string): void {
    this.aplicar(() => this.tipo.set(valor as TipoLancamento | ''));
  }

  protected escolherSituacao(valor: string): void {
    this.aplicar(() => this.situacao.set(valor as Situacao));
  }

  protected alternarTipoRapido(): void {
    this.escolherTipo(this.tipo() === 'DESPESA' ? '' : 'DESPESA');
  }

  protected alternarPendentes(): void {
    this.escolherSituacao(this.situacao() === 'PENDENTE' ? '' : 'PENDENTE');
  }

  protected digitarBusca(texto: string): void {
    this.buscaDigitada.next(texto);
  }

  protected limparFiltros(): void {
    const campo = this.campoBusca()?.nativeElement;
    if (campo) campo.value = '';
    this.aplicar(() => {
      this.contaId.set('');
      this.categoriaId.set('');
      this.tipo.set('');
      this.situacao.set('');
      this.busca.set('');
    });
  }

  protected irParaPagina(pagina: number): void {
    this.pagina.set(pagina);
    this.carregar();
  }

  protected transferir(): void {
    abrirDialogoTransferencia(this.dialog, this.breakpoints)
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((transferencia) => {
        if (!transferencia) return;
        this.transferida.set(true);
        this.carregar();
      });
  }

  protected novo(): void {
    abrirDialogoLancamento(this.dialog, this.breakpoints)
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((lancamento) => {
        if (!lancamento) return;
        this.aviso.set('');
        this.avisoErro.set('');
        this.ultimo.set(lancamento);
        this.avisarOrcamento(lancamento);
        this.carregar();
      });
  }

  /** HU-16: o 201/200 só traz `alertaOrcamento` quando o status vira ATENCAO ou ESTOURADO. */
  private avisarOrcamento(lancamento: Lancamento): void {
    if (lancamento.alertaOrcamento) abrirAvisoOrcamento(this.snackBar, lancamento.alertaOrcamento);
  }

  /** Lados de transferência não são editados por aqui (contrato do PUT). */
  protected editavel(item: Lancamento): boolean {
    return !item.transferenciaId;
  }

  protected editar(item: Lancamento): void {
    abrirDialogoLancamento(this.dialog, this.breakpoints, item)
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((atualizado) => {
        if (!atualizado) return;
        this.ultimo.set(null);
        this.avisoErro.set('');
        this.aviso.set(`Lançamento “${atualizado.descricao}” atualizado.`);
        this.avisarOrcamento(atualizado);
        this.carregar();
      });
  }

  protected excluir(item: Lancamento): void {
    this.dialog
      .open<DialogoExcluirLancamento, Lancamento, EscopoExclusao | false>(
        DialogoExcluirLancamento,
        {
          data: item,
          width: '26rem',
          maxWidth: '95vw',
        },
      )
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((escopo) => {
        if (escopo) this.confirmarExclusao(item, escopo);
      });
  }

  private confirmarExclusao(item: Lancamento, escopo: EscopoExclusao): void {
    this.aviso.set('');
    this.avisoErro.set('');
    this.api
      .excluir(item.id, item.parcelamento ? escopo : undefined)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.ultimo.set(null);
          this.aviso.set(
            escopo === 'ESTA' || !item.parcelamento
              ? `Lançamento “${item.descricao}” excluído.`
              : `Parcelas de “${item.descricao}” excluídas.`,
          );
          // Se a página ficou vazia, volta uma página para não mostrar uma lista em branco.
          if (this.pagina() > 0 && (this.dados()?.content.length ?? 0) <= 1) {
            this.pagina.set(this.pagina() - 1);
          }
          this.carregar();
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          const naoExiste = erro.status === 404;
          this.avisoErro.set(
            naoExiste
              ? 'Este lançamento não existe mais.'
              : 'Não foi possível excluir o lançamento. Tente novamente.',
          );
          if (naoExiste) this.carregar();
        },
      });
  }

  /** Só lançamento pendente pode ser marcado como pago. */
  protected pagavel(item: Lancamento): boolean {
    return !item.pago;
  }

  protected pagar(item: Lancamento): void {
    if (this.pagando().has(item.id)) return;
    this.aviso.set('');
    this.avisoErro.set('');
    this.pagando.update((ids) => new Set(ids).add(item.id));
    this.api
      .pagar(item.id)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() =>
          this.pagando.update((ids) => {
            const restantes = new Set(ids);
            restantes.delete(item.id);
            return restantes;
          }),
        ),
      )
      .subscribe({
        next: () => {
          this.ultimo.set(null);
          this.aviso.set(`Lançamento “${item.descricao}” marcado como pago.`);
          // Recarrega para a lista, os filtros e os totais virem da API.
          this.carregar();
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 401) return;
          // O item continua como estava na lista.
          this.avisoErro.set(
            erro.status === 404
              ? 'Este lançamento não existe mais. Não foi possível marcá-lo como pago.'
              : 'Não foi possível marcar o lançamento como pago. Tente novamente.',
          );
        },
      });
  }

  protected sinal(item: Lancamento): string {
    if (item.transferenciaId) return '';
    return item.tipo === 'RECEITA' ? '+ ' : '− ';
  }

  protected detalhe(item: Lancamento): string {
    const partes: string[] = [];
    if (item.transferenciaId) partes.push('Transferência');
    else if (item.categoria) partes.push(item.categoria.nome);
    partes.push(item.conta.nome);
    if (item.parcelamento) partes.push(`${item.parcelamento.numero}/${item.parcelamento.total}`);
    if (!item.pago) partes.push('Pendente');
    return partes.join(' · ');
  }

  private rotuloDia(data: string): string {
    const [a, m, d] = data.split('-').map(Number);
    const texto = formatoDia.format(new Date(a, m - 1, d)).replace('-feira', '');
    return texto.charAt(0).toUpperCase() + texto.slice(1);
  }
}
