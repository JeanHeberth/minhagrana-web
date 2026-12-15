import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { finalize, forkJoin } from 'rxjs';
import { Categoria, CategoriasService } from '../categorias/categorias-service';
import { Conta, ContasService } from '../contas/contas-service';
import { formatarMoeda, lerValorPositivo, mascararValorPositivo } from '../contas/moeda';
import {
  MAX_PARCELAS,
  MIN_PARCELAS,
  PreviaParcelas,
  lerParcelas,
  previaParcelas,
} from './parcelamento';
import { configDialogoFormulario, erroApiDe, mensagemDeErroApi } from './erro-formulario-api';
import {
  Lancamento,
  LancamentoRequest,
  LancamentoUpdateRequest,
  LancamentosService,
  TipoLancamento,
} from './lancamentos-service';

export const DATA_MINIMA = '2000-01-01';
const MENSAGEM_GERAL = 'Não foi possível salvar. Tente novamente.';
const CAMPOS = [
  'tipo',
  'valor',
  'descricao',
  'data',
  'contaId',
  'categoriaId',
  'observacao',
  'parcelas',
];
const MENSAGEM_PARCELAS = `Informe de ${MIN_PARCELAS} a ${MAX_PARCELAS} parcelas.`;

export function formatarData(data: Date): string {
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const dia = String(data.getDate()).padStart(2, '0');
  return `${data.getFullYear()}-${mes}-${dia}`;
}

export function dataMaxima(hoje = new Date()): string {
  const limite = new Date(hoje.getFullYear() + 5, hoje.getMonth(), hoje.getDate());
  return formatarData(limite);
}

/** Abre o diálogo T07 (novo ou, com `lancamento`, edição); em celular ele ocupa a tela toda. */
export function abrirDialogoLancamento(
  dialog: MatDialog,
  breakpoints: BreakpointObserver,
  lancamento?: Lancamento,
) {
  const config = configDialogoFormulario(
    breakpoints,
    'input-valor-lancamento',
    lancamento ? { data: lancamento } : {},
  );
  return dialog.open<DialogoLancamento, Lancamento | undefined, Lancamento>(
    DialogoLancamento,
    config,
  );
}

@Component({
  selector: 'app-dialogo-lancamento',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatDialogModule,
    MatInputModule,
    MatSlideToggleModule,
  ],
  templateUrl: './dialogo-lancamento.html',
  styleUrl: './dialogo-lancamento.scss',
})
export class DialogoLancamento {
  private readonly dialogRef = inject<MatDialogRef<DialogoLancamento, Lancamento>>(MatDialogRef);
  private readonly api = inject(LancamentosService);
  private readonly contasApi = inject(ContasService);
  private readonly categoriasApi = inject(CategoriasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  /** Lançamento em edição (T07 preenchido a partir da lista); ausente no lançamento novo. */
  protected readonly edicao = inject<Lancamento | null>(MAT_DIALOG_DATA, { optional: true });

  private valorMascarado = '';
  protected readonly minData = DATA_MINIMA;
  protected readonly maxData = dataMaxima();
  protected readonly contas = signal<Conta[]>([]);
  private readonly categorias = signal<Categoria[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroCarga = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erroGeral = signal('');
  protected readonly tipo = signal<TipoLancamento>(this.edicao?.tipo ?? 'DESPESA');
  protected readonly categoriasDoTipo = computed(() =>
    this.categorias().filter((categoria) => categoria.tipo === this.tipo()),
  );

  protected readonly form = this.fb.group({
    tipo: [(this.edicao?.tipo ?? 'DESPESA') as TipoLancamento],
    valor: [this.edicao ? formatarMoeda(this.edicao.valor) : ''],
    descricao: [this.edicao?.descricao ?? ''],
    data: [this.edicao?.data ?? formatarData(new Date())],
    contaId: [this.edicao?.conta.id ?? ''],
    categoriaId: [this.edicao?.categoria?.id ?? ''],
    pago: [this.edicao?.pago ?? true],
    observacao: [this.edicao?.observacao ?? ''],
    parcelado: [false],
    parcelas: ['2'],
  });
  protected readonly minParcelas = MIN_PARCELAS;
  protected readonly maxParcelas = MAX_PARCELAS;
  private readonly valorDigitado = signal<number | null>(null);
  private readonly parcelasDigitadas = signal<number | null>(2);
  protected readonly parcelado = signal(false);
  /** Prévia do valor de cada parcela, só com valor e número de parcelas válidos. */
  protected readonly previa = computed(() =>
    this.parcelado() ? previaParcelas(this.valorDigitado(), this.parcelasDigitadas()) : null,
  );

  constructor() {
    if (this.edicao) this.valorMascarado = formatarMoeda(this.edicao.valor);
    this.carregarListas();
    this.form.controls.parcelado.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => this.parcelado.set(valor));
    this.form.controls.parcelas.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => this.parcelasDigitadas.set(lerParcelas(valor)));
    this.form.controls.valor.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((valor) => this.valorDigitado.set(lerValorPositivo(valor)));
    for (const campo of CAMPOS) {
      const controle = this.form.get(campo);
      controle?.valueChanges
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.limparErroApi(controle));
    }
  }

  protected carregarListas(): void {
    this.carregando.set(true);
    this.erroCarga.set(false);
    forkJoin({ contas: this.contasApi.listar(false), categorias: this.categoriasApi.listar() })
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: ({ contas, categorias }) => {
          const ativas = contas.filter((conta) => !conta.arquivada);
          const atual = this.edicao?.conta;
          // A conta do lançamento editado continua escolhível mesmo arquivada, para o campo não ficar vazio.
          if (atual && !ativas.some((conta) => conta.id === atual.id)) {
            const arquivada = contas.find((conta) => conta.id === atual.id);
            if (arquivada) ativas.push(arquivada);
          }
          this.contas.set(ativas);
          this.categorias.set(categorias);
        },
        error: () => this.erroCarga.set(true),
      });
  }

  protected trocarTipo(tipo: TipoLancamento): void {
    if (tipo === this.tipo()) return;
    this.tipo.set(tipo);
    this.form.controls.tipo.setValue(tipo);
    this.form.controls.categoriaId.setValue('');
  }

  protected mascarar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    // O controle já recebeu o texto bruto antes deste handler, por isso o anterior é guardado à parte.
    const mascarado = mascararValorPositivo(campo.value, this.valorMascarado);
    this.valorMascarado = mascarado;
    campo.value = mascarado;
    this.form.controls.valor.setValue(mascarado);
  }

  protected textoPrevia(p: PreviaParcelas): string {
    const ultima =
      p.valorUltima === p.valorParcela ? '' : ` (a última de ${formatarMoeda(p.valorUltima)})`;
    return `${p.parcelas}x de ${formatarMoeda(p.valorParcela)}${ultima}. Só a primeira parcela segue a opção de pago; as demais ficam pendentes.`;
  }

  protected erroDe(campo: string): string {
    return erroApiDe(this.form, campo);
  }

  protected cancelar(): void {
    this.dialogRef.close();
  }

  protected salvar(): void {
    if (this.salvando() || this.carregando() || this.erroCarga()) return;
    const v = this.form.getRawValue();
    const valor = lerValorPositivo(v.valor);
    const requisicao: LancamentoRequest = {
      tipo: v.tipo,
      pago: v.pago,
      ...(v.descricao.trim() ? { descricao: v.descricao.trim() } : {}),
      ...(valor !== null ? { valor } : {}),
      ...(v.data ? { data: v.data } : {}),
      ...(v.contaId ? { contaId: v.contaId } : {}),
      ...(v.categoriaId ? { categoriaId: v.categoriaId } : {}),
      ...(v.observacao.trim() ? { observacao: v.observacao.trim() } : {}),
    };
    if (!this.edicao && v.parcelado) {
      const parcelas = lerParcelas(v.parcelas);
      if (parcelas === null) {
        this.form.controls.parcelas.setErrors({ api: MENSAGEM_PARCELAS });
        this.form.controls.parcelas.markAsTouched();
        return;
      }
      requisicao.parcelas = parcelas;
    }
    this.erroGeral.set('');
    this.salvando.set(true);
    const chamada = this.edicao
      ? this.api.editar(this.edicao.id, this.montarEdicao(requisicao, v.observacao))
      : this.api.criar(requisicao);
    chamada
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (lancamento) => this.dialogRef.close(lancamento),
        error: (erro: HttpErrorResponse) => this.tratarErro(erro),
      });
  }

  /** O PUT não recebe o tipo; `observacao: null` limpa o campo (D4 do MG-65). */
  private montarEdicao(r: LancamentoRequest, observacao: string): LancamentoUpdateRequest {
    return {
      descricao: r.descricao,
      valor: r.valor,
      data: r.data,
      contaId: r.contaId,
      categoriaId: r.categoriaId,
      pago: r.pago,
      observacao: observacao.trim() || null,
    };
  }

  private tratarErro(erro: HttpErrorResponse): void {
    if (erro.status === 401) {
      // O interceptor já tentou renovar e levou ao login: o diálogo não tem mais o que fazer.
      this.dialogRef.close();
      return;
    }
    const mensagem = mensagemDeErroApi(erro, this.form, CAMPOS, MENSAGEM_GERAL);
    if (mensagem !== null) this.erroGeral.set(mensagem);
  }

  private limparErroApi(controle: AbstractControl | null): void {
    if (controle?.hasError('api')) controle.setErrors(null);
  }
}
