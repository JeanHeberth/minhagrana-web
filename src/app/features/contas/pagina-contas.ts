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
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule, MatMenuTrigger } from '@angular/material/menu';
import { Observable, finalize } from 'rxjs';
import { DialogoConfirmarExclusao } from './dialogo-confirmar-exclusao';
import { Conta, ContaRequest, ContasService, TIPOS_CONTA, TipoConta } from './contas-service';
import { formatarMoeda, lerMoeda, mascararMoeda } from './moeda';

const COR_PADRAO = '#12805c';

@Component({
  selector: 'app-pagina-contas',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
  ],
  templateUrl: './pagina-contas.html',
  styleUrl: './pagina-contas.scss',
})
export class PaginaContas {
  private readonly api = inject(ContasService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly injector = inject(Injector);
  private readonly nomeConta = viewChild<ElementRef<HTMLInputElement>>('nomeConta');
  private origemEdicao: MatMenuTrigger | null = null;

  protected readonly tipos = TIPOS_CONTA;
  protected readonly formatar = formatarMoeda;
  protected readonly contas = signal<Conta[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);
  protected readonly mostrarArquivadas = signal(false);
  protected readonly saldoTotal = computed(
    () =>
      this.contas()
        .filter((conta) => !conta.arquivada)
        .reduce((soma, conta) => soma + Math.round(conta.saldoAtual * 100), 0) / 100,
  );

  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Conta | null>(null);
  protected readonly salvando = signal(false);
  protected readonly erroForm = signal('');
  protected readonly erroAcao = signal('');
  protected readonly conflitoExclusao = signal<Conta | null>(null);

  protected readonly form = this.fb.group({
    nome: [
      '',
      [
        Validators.required,
        Validators.maxLength(60),
        (c: { value: string }) => (c.value.trim() ? null : { required: true }),
      ],
    ],
    tipo: ['CORRENTE' as TipoConta, Validators.required],
    saldoInicial: ['', [Validators.required, Validators.pattern(/\d/)]],
    cor: [COR_PADRAO],
  });

  constructor() {
    this.carregar();
  }

  protected rotuloTipo(tipo: TipoConta): string {
    return this.tipos.find((t) => t.valor === tipo)?.rotulo ?? tipo;
  }

  protected icone(tipo: TipoConta): string {
    return this.tipos.find((t) => t.valor === tipo)?.icone ?? 'account_balance';
  }

  protected carregar(): void {
    this.carregando.set(true);
    this.erro.set(false);
    this.api
      .listar(this.mostrarArquivadas())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (contas) => this.contas.set(contas),
        error: () => this.erro.set(true),
      });
  }

  protected alternarArquivadas(marcado: boolean): void {
    this.mostrarArquivadas.set(marcado);
    this.carregar();
  }

  protected abrirNova(): void {
    this.origemEdicao = null;
    this.editando.set(null);
    this.erroForm.set('');
    this.form.reset({ nome: '', tipo: 'CORRENTE', saldoInicial: '', cor: COR_PADRAO });
    this.abrirForm();
  }

  protected abrirEdicao(conta: Conta, origem: MatMenuTrigger): void {
    this.origemEdicao = origem;
    this.editando.set(conta);
    this.erroForm.set('');
    this.form.reset({
      nome: conta.nome,
      tipo: conta.tipo,
      saldoInicial: formatarMoeda(conta.saldoInicial),
      cor: conta.cor?.toLowerCase() ?? COR_PADRAO,
    });
    this.abrirForm();
  }

  protected fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
    this.origemEdicao?.focus();
    this.origemEdicao = null;
  }

  protected mascarar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const mascarado = mascararMoeda(campo.value);
    campo.value = mascarado;
    this.form.controls.saldoInicial.setValue(mascarado);
  }

  protected alternarSinalSaldo(): void {
    const saldo = this.form.controls.saldoInicial;
    const texto = saldo.value;
    saldo.setValue(texto.startsWith('-') ? texto.slice(1) : mascararMoeda(`-${texto}`));
    saldo.markAsDirty();
  }

  protected salvar(): void {
    if (this.salvando()) return;
    const { nome, tipo, saldoInicial, cor } = this.form.getRawValue();
    const saldo = lerMoeda(saldoInicial);
    if (this.form.invalid || saldo === null) {
      this.form.markAllAsTouched();
      return;
    }
    const requisicao: ContaRequest = {
      nome: nome.trim(),
      tipo,
      saldoInicial: saldo,
      cor,
    };
    const conta = this.editando();
    this.erroForm.set('');
    this.salvando.set(true);
    (conta ? this.api.editar(conta.id, requisicao) : this.api.criar(requisicao))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.fecharForm();
          this.carregar();
        },
        error: (erro: HttpErrorResponse) => {
          if (erro.status === 409) {
            this.form.controls.nome.setErrors({ duplicado: true });
            this.form.controls.nome.markAsTouched();
            return;
          }
          this.erroForm.set(
            erro.status === 400
              ? 'Revise os dados da conta.'
              : 'Não foi possível salvar a conta. Tente novamente.',
          );
        },
      });
  }

  protected arquivar(conta: Conta): void {
    this.executar(this.api.arquivar(conta.id), 'arquivar');
  }

  protected desarquivar(conta: Conta): void {
    this.executar(this.api.desarquivar(conta.id), 'desarquivar');
  }

  protected arquivarDoConflito(): void {
    const conta = this.conflitoExclusao();
    if (!conta) return;
    this.conflitoExclusao.set(null);
    this.arquivar(conta);
  }

  protected pedirExclusao(conta: Conta, origem: MatMenuTrigger): void {
    this.dialog
      .open<DialogoConfirmarExclusao, { nome: string }, boolean>(DialogoConfirmarExclusao, {
        data: { nome: conta.nome },
        restoreFocus: false,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmada) => {
        origem.focus();
        if (confirmada) this.excluir(conta);
      });
  }

  private abrirForm(): void {
    this.formAberto.set(true);
    afterNextRender(() => this.nomeConta()?.nativeElement.focus(), { injector: this.injector });
  }

  private excluir(conta: Conta): void {
    this.conflitoExclusao.set(null);
    this.executar(this.api.excluir(conta.id), 'excluir', conta);
  }

  private executar(
    chamada: Observable<void>,
    acao: 'arquivar' | 'desarquivar' | 'excluir',
    conta?: Conta,
  ): void {
    this.erroAcao.set('');
    chamada.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => this.carregar(),
      error: (erro: HttpErrorResponse) => {
        if (acao === 'excluir' && erro.status === 409 && conta) {
          this.conflitoExclusao.set(conta);
        } else {
          this.erroAcao.set(
            erro.status === 404
              ? 'A conta não foi encontrada.'
              : 'Não foi possível concluir a ação. Tente novamente.',
          );
        }
      },
    });
  }
}
