import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Observable, Subscription, finalize } from 'rxjs';
import { Categoria, CategoriasService } from '../categorias/categorias-service';
import { formatarMoeda, lerValorPositivo, mascararValorPositivo } from '../contas/moeda';
import { DialogoExcluirOrcamento } from './dialogo-excluir-orcamento';
import { Orcamento, OrcamentosService, StatusOrcamento } from './orcamentos-service';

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

const MESES_CURTOS = [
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

const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  OK: 'OK',
  ATENCAO: 'ATENÇÃO',
  ESTOURADO: 'ESTOURADO',
};

const GRAVIDADE: Record<StatusOrcamento, number> = { ESTOURADO: 0, ATENCAO: 1, OK: 2 };

/** ESTOURADO, depois ATENCAO, depois OK; dentro do status, nome da categoria em pt-BR. */
export function ordenarOrcamentos(lista: readonly Orcamento[]): Orcamento[] {
  return [...lista].sort(
    (a, b) =>
      GRAVIDADE[a.status] - GRAVIDADE[b.status] ||
      a.categoria.nome.localeCompare(b.categoria.nome, 'pt-BR', { sensitivity: 'base' }),
  );
}

/**
 * Percentual arredondado ao inteiro mais próximo. De 99,5 a 99,99 mostra 99%, para não
 * contradizer o status ATENÇÃO (só 100% ou mais é ESTOURADO).
 */
export function percentualInteiro(percentual: number): number {
  return percentual >= 99.5 && percentual < 100 ? 99 : Math.round(percentual);
}

const dois = (n: number) => String(n).padStart(2, '0');

@Component({
  selector: 'app-pagina-orcamentos',
  imports: [ReactiveFormsModule, MatButtonModule, MatCardModule, MatIconModule, MatInputModule],
  templateUrl: './pagina-orcamentos.html',
  styleUrl: './pagina-orcamentos.scss',
})
export class PaginaOrcamentos {
  private readonly api = inject(OrcamentosService);
  private readonly categoriasApi = inject(CategoriasService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly injector = inject(Injector);
  private readonly campoLimite = viewChild<ElementRef<HTMLInputElement>>('campoLimite');
  private readonly botaoNovo = viewChild<ElementRef<HTMLButtonElement>>('botaoNovo');
  private origemForm: { focus(): void } | null = null;
  private listagem?: Subscription;
  private limiteMascarado = '';

  private readonly hoje = new Date();
  protected readonly ano = signal(this.hoje.getFullYear());
  /** Mês de 0 a 11. */
  protected readonly mes = signal(this.hoje.getMonth());
  protected readonly rotuloMes = computed(() => `${MESES[this.mes()]} ${this.ano()}`);
  /** Rótulo curto da pílula do cabeçalho, ex.: "Jan 2027". */
  protected readonly rotuloMesCurto = computed(() => `${MESES_CURTOS[this.mes()]} ${this.ano()}`);
  /** Mês consultado, no formato AAAA-MM da API. */
  protected readonly mesApi = computed(() => `${this.ano()}-${dois(this.mes() + 1)}`);

  protected readonly orcamentos = signal<Orcamento[]>([]);
  protected readonly ordenados = computed(() => ordenarOrcamentos(this.orcamentos()));
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);
  protected readonly erroAcao = signal('');
  protected readonly aviso = signal('');

  /** Só categorias de despesa ativas e ainda sem orçamento no mês (RN12). */
  protected readonly disponiveis = computed(() => {
    const usadas = new Set(this.orcamentos().map((o) => o.categoria.id));
    return this.categorias().filter((c) => c.tipo === 'DESPESA' && c.ativa && !usadas.has(c.id));
  });

  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Orcamento | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erroForm = signal('');
  protected readonly copiando = signal(false);

  protected readonly form = this.fb.group({
    categoriaId: ['', Validators.required],
    valorLimite: ['', Validators.required],
  });

  constructor() {
    this.categoriasApi
      .listar()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({ next: (categorias) => this.categorias.set(categorias) });
    this.carregar();
  }

  protected rotuloStatus(status: StatusOrcamento): string {
    return ROTULO_STATUS[status];
  }

  protected inicial(nome: string): string {
    return nome.trim().charAt(0).toLocaleUpperCase('pt-BR');
  }

  protected moeda(valor: number): string {
    return formatarMoeda(valor);
  }

  /** A barra nunca passa de 100%; o texto mostra o percentual real. */
  protected larguraBarra(percentual: number): number {
    return Math.min(Math.max(percentual, 0), 100);
  }

  protected percentualTexto(percentual: number): string {
    return `${percentualInteiro(percentual).toLocaleString('pt-BR')}%`;
  }

  protected carregar(): void {
    // Evita que a resposta de um mês anterior sobrescreva o atual.
    this.listagem?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(false);
    this.listagem = this.api
      .listar(this.mesApi())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (orcamentos) => this.orcamentos.set(orcamentos),
        error: () => this.erro.set(true),
      });
  }

  protected mudarMes(delta: number): void {
    const data = new Date(this.ano(), this.mes() + delta, 1);
    this.ano.set(data.getFullYear());
    this.mes.set(data.getMonth());
    this.fecharForm(false);
    this.aviso.set('');
    this.erroAcao.set('');
    this.orcamentos.set([]);
    this.carregar();
  }

  protected abrirNovo(origem: { focus(): void }): void {
    this.origemForm = origem;
    this.editando.set(null);
    this.erroForm.set('');
    this.limiteMascarado = '';
    this.form.reset({ categoriaId: '', valorLimite: '' });
    this.form.controls.categoriaId.enable();
    this.abrirForm();
  }

  protected abrirEdicao(orcamento: Orcamento, origem: { focus(): void }): void {
    this.origemForm = origem;
    this.editando.set(orcamento);
    this.erroForm.set('');
    this.limiteMascarado = formatarMoeda(orcamento.valorLimite);
    this.form.reset({ categoriaId: orcamento.categoria.id, valorLimite: this.limiteMascarado });
    // A categoria não muda na edição: só o limite.
    this.form.controls.categoriaId.disable();
    this.abrirForm();
  }

  protected fecharForm(devolverFoco = true): void {
    this.formAberto.set(false);
    this.editando.set(null);
    if (devolverFoco) this.focarDepois(this.origemForm);
    this.origemForm = null;
  }

  protected mascarar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const mascarado = mascararValorPositivo(campo.value, this.limiteMascarado);
    this.limiteMascarado = mascarado;
    campo.value = mascarado;
    this.form.controls.valorLimite.setValue(mascarado);
  }

  protected erroLimite(): string {
    const limite = lerValorPositivo(this.form.controls.valorLimite.value);
    return limite === null || limite <= 0
      ? 'Informe um limite maior que zero.'
      : 'Informe um limite válido.';
  }

  protected salvar(): void {
    if (this.salvando()) return;
    const limite = lerValorPositivo(this.form.controls.valorLimite.value);
    if (this.form.invalid || limite === null || limite <= 0) {
      this.form.markAllAsTouched();
      if (limite === null || limite <= 0) {
        this.form.controls.valorLimite.setErrors({ limite: true });
      }
      return;
    }
    const orcamento = this.editando();
    this.erroForm.set('');
    this.salvando.set(true);
    const chamada = orcamento
      ? this.api.editar(orcamento.id, limite)
      : this.api.criar({
          categoriaId: this.form.controls.categoriaId.value,
          mes: this.mesApi(),
          valorLimite: limite,
        });
    chamada
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.aviso.set(orcamento ? 'Orçamento atualizado.' : 'Orçamento criado.');
          this.fecharForm();
          this.carregar();
        },
        error: (erro: HttpErrorResponse) => this.tratarErroAoSalvar(erro),
      });
  }

  protected copiarMesAnterior(): void {
    if (this.copiando()) return;
    const anterior = new Date(this.ano(), this.mes() - 1, 1);
    const de = `${anterior.getFullYear()}-${dois(anterior.getMonth() + 1)}`;
    this.erroAcao.set('');
    this.aviso.set('');
    this.copiando.set(true);
    this.api
      .copiar(de, this.mesApi())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.copiando.set(false)),
      )
      .subscribe({
        next: (criados) => {
          this.aviso.set(
            criados.length === 0
              ? 'Nenhum orçamento novo foi copiado do mês anterior.'
              : criados.length === 1
                ? '1 orçamento copiado do mês anterior.'
                : `${criados.length} orçamentos copiados do mês anterior.`,
          );
          this.carregar();
        },
        error: () => this.erroAcao.set('Não foi possível copiar o mês anterior. Tente novamente.'),
      });
  }

  protected pedirExclusao(orcamento: Orcamento, origem: { focus(): void }): void {
    this.dialog
      .open<DialogoExcluirOrcamento, { nome: string }, boolean>(DialogoExcluirOrcamento, {
        data: { nome: orcamento.categoria.nome },
        restoreFocus: false,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmada) => {
        origem.focus();
        if (!confirmada) return;
        this.executar(this.api.excluir(orcamento.id), 'Orçamento excluído.');
      });
  }

  private executar(chamada: Observable<void>, sucesso: string): void {
    this.erroAcao.set('');
    this.aviso.set('');
    chamada.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        this.aviso.set(sucesso);
        // A linha some da lista: o foco volta para um ponto estável.
        this.focarDepois(this.botaoNovo()?.nativeElement ?? null);
        this.carregar();
      },
      error: (erro: HttpErrorResponse) => {
        this.erroAcao.set(
          erro.status === 404
            ? 'O orçamento não foi encontrado.'
            : 'Não foi possível concluir a ação. Tente novamente.',
        );
        if (erro.status === 404) this.carregar();
      },
    });
  }

  private tratarErroAoSalvar(erro: HttpErrorResponse): void {
    if (erro.status === 409) {
      this.erroForm.set('Já existe um orçamento para esta categoria neste mês.');
      this.carregar();
    } else if (erro.status === 422) {
      this.erroForm.set('O orçamento só vale para categorias de despesa.');
    } else if (erro.status === 404) {
      this.erroForm.set('O orçamento ou a categoria não foi encontrado.');
    } else if (erro.status === 400) {
      this.erroForm.set('Revise os dados do orçamento.');
    } else {
      this.erroForm.set('Não foi possível salvar o orçamento. Tente novamente.');
    }
  }

  private abrirForm(): void {
    this.formAberto.set(true);
    afterNextRender(() => this.campoLimite()?.nativeElement.focus(), { injector: this.injector });
  }

  private focarDepois(alvo: { focus(): void } | null): void {
    afterNextRender(() => alvo?.focus(), { injector: this.injector });
  }
}
