import { BreakpointObserver } from '@angular/cdk/layout';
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
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatCardModule } from '@angular/material/card';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatMenuModule } from '@angular/material/menu';
import { MatTabsModule } from '@angular/material/tabs';
import { Observable, Subscription, finalize, map } from 'rxjs';
import {
  Categoria,
  CategoriaRequest,
  CategoriasService,
  TipoCategoria,
} from './categorias-service';
import { DialogoExcluirCategoria } from './dialogo-excluir-categoria';

const COR_PADRAO = '#12805c';

/** Nomes do Material Symbols aprovados pelo PO no MG-55. */
const ICONES: readonly string[] = [
  'shopping_cart',
  'pets',
  'restaurant',
  'home',
  'directions_car',
  'fitness_center',
  'school',
  'medical_services',
  'sports_esports',
  'checkroom',
  'receipt_long',
  'payments',
  'work',
  'savings',
  'redeem',
  'trending_up',
];

const ABAS: readonly { tipo: TipoCategoria; rotulo: string; id: string; opcao: string }[] = [
  { tipo: 'DESPESA', rotulo: 'Despesas', id: 'aba-despesas', opcao: 'Despesa' },
  { tipo: 'RECEITA', rotulo: 'Receitas', id: 'aba-receitas', opcao: 'Receita' },
];

@Component({
  selector: 'app-pagina-categorias',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatCardModule,
    MatCheckboxModule,
    MatIconModule,
    MatInputModule,
    MatMenuModule,
    MatTabsModule,
  ],
  templateUrl: './pagina-categorias.html',
  styleUrl: './pagina-categorias.scss',
})
export class PaginaCategorias {
  private readonly api = inject(CategoriasService);
  private readonly dialog = inject(MatDialog);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;
  private readonly injector = inject(Injector);
  private readonly campoNome = viewChild<ElementRef<HTMLInputElement>>('campoNome');
  private readonly botaoNova = viewChild<ElementRef<HTMLButtonElement>>('botaoNova');
  private origemEdicao: { focus(): void } | null = null;
  private listagem?: Subscription;

  /** Mesmo ponto de quebra do shell: no celular as ações ficam em um menu. */
  protected readonly celular = toSignal(
    inject(BreakpointObserver)
      .observe('(max-width: 600px)')
      .pipe(map((estado) => estado.matches)),
    { initialValue: false },
  );

  protected readonly abas = ABAS;
  protected readonly categorias = signal<Categoria[]>([]);
  protected readonly aba = signal<TipoCategoria>('DESPESA');
  protected readonly mostrarInativas = signal(false);
  protected readonly visiveis = computed(() =>
    this.categorias().filter(
      (categoria) => categoria.tipo === this.aba() && (categoria.ativa || this.mostrarInativas()),
    ),
  );
  protected readonly carregando = signal(true);
  protected readonly erro = signal(false);

  protected readonly formAberto = signal(false);
  protected readonly editando = signal<Categoria | null>(null);
  /** Um ícone já gravado fora da lista continua disponível, para a edição não o perder. */
  protected readonly icones = computed(() => {
    const atual = this.editando()?.icone;
    return atual && !ICONES.includes(atual) ? [atual, ...ICONES] : ICONES;
  });
  protected readonly salvando = signal(false);
  protected readonly erroForm = signal('');
  protected readonly erroAcao = signal('');
  protected readonly conflitoExclusao = signal<Categoria | null>(null);

  protected readonly form = this.fb.group({
    nome: [
      '',
      [
        Validators.required,
        Validators.maxLength(40),
        (c: { value: string }) => (c.value.trim() ? null : { required: true }),
      ],
    ],
    tipo: ['DESPESA' as TipoCategoria, Validators.required],
    icone: [''],
    cor: [COR_PADRAO],
  });

  constructor() {
    // O nome repetido vale só para o tipo enviado: trocar o tipo revalida o campo.
    this.form.controls.tipo.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.form.controls.nome.updateValueAndValidity());
    this.carregar();
  }

  protected total(tipo: TipoCategoria): number {
    return this.categorias().filter((categoria) => categoria.tipo === tipo && categoria.ativa)
      .length;
  }

  protected carregar(): void {
    // Evita que a resposta de uma consulta anterior sobrescreva a atual.
    this.listagem?.unsubscribe();
    this.carregando.set(true);
    this.erro.set(false);
    this.listagem = this.api
      .listar(this.mostrarInativas())
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (categorias) => this.categorias.set(categorias),
        error: () => this.erro.set(true),
      });
  }

  protected alternarInativas(mostrar: boolean): void {
    this.mostrarInativas.set(mostrar);
    this.carregar();
  }

  protected abrirNova(origem: { focus(): void }): void {
    this.origemEdicao = origem;
    this.editando.set(null);
    this.erroForm.set('');
    this.form.reset({ nome: '', tipo: this.aba(), icone: '', cor: COR_PADRAO });
    this.abrirForm();
  }

  protected abrirEdicao(categoria: Categoria, origem: { focus(): void }): void {
    this.origemEdicao = origem;
    this.editando.set(categoria);
    this.erroForm.set('');
    this.form.reset({
      nome: categoria.nome,
      tipo: categoria.tipo,
      icone: categoria.icone ?? '',
      cor: categoria.cor?.toLowerCase() ?? COR_PADRAO,
    });
    this.abrirForm();
  }

  protected fecharForm(): void {
    this.formAberto.set(false);
    this.editando.set(null);
    this.focarDepois(this.origemEdicao);
    this.origemEdicao = null;
  }

  protected salvar(): void {
    if (this.salvando()) return;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { nome, tipo, icone, cor } = this.form.getRawValue();
    const requisicao: CategoriaRequest = {
      nome: nome.trim(),
      tipo,
      ...(icone ? { icone } : {}),
      cor,
    };
    const categoria = this.editando();
    this.erroForm.set('');
    this.salvando.set(true);
    (categoria ? this.api.editar(categoria.id, requisicao) : this.api.criar(requisicao))
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: () => {
          this.aba.set(tipo);
          this.fecharForm();
          this.carregar();
        },
        error: (erro: HttpErrorResponse) => this.tratarErroAoSalvar(erro, categoria, tipo),
      });
  }

  protected reativar(categoria: Categoria): void {
    this.conflitoExclusao.set(null);
    this.executar(this.api.ativar(categoria.id));
  }

  protected desativar(categoria: Categoria): void {
    this.conflitoExclusao.set(null);
    this.executar(this.api.desativar(categoria.id));
  }

  protected pedirExclusao(categoria: Categoria, origem: { focus(): void }): void {
    this.dialog
      .open<DialogoExcluirCategoria, { nome: string }, boolean>(DialogoExcluirCategoria, {
        data: { nome: categoria.nome },
        restoreFocus: false,
      })
      .afterClosed()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((confirmada) => {
        origem.focus();
        if (!confirmada) return;
        this.conflitoExclusao.set(null);
        this.executar(this.api.excluir(categoria.id), categoria);
      });
  }

  /** O 409 tem duas causas na edição; com troca de tipo, vale o motivo devolvido pela API. */
  private tratarErroAoSalvar(
    erro: HttpErrorResponse,
    categoria: Categoria | null,
    tipo: TipoCategoria,
  ): void {
    if (erro.status === 409) {
      const motivo: unknown = erro.error?.detail;
      if (categoria && categoria.tipo !== tipo && typeof motivo === 'string') {
        this.erroForm.set(motivo);
        return;
      }
      this.form.controls.nome.setErrors({ duplicado: true });
      this.form.controls.nome.markAsTouched();
      return;
    }
    this.erroForm.set(
      erro.status === 400
        ? 'Revise os dados da categoria.'
        : 'Não foi possível salvar a categoria. Tente novamente.',
    );
  }

  /** Reativa, desativa ou exclui; com `excluida`, o 409 oferece a desativação (RN08). */
  private executar(chamada: Observable<void>, excluida?: Categoria): void {
    this.erroAcao.set('');
    chamada.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: () => {
        // A linha acionada some da lista: o foco volta para um ponto estável.
        this.focarDepois(this.botaoNova()?.nativeElement ?? null);
        this.carregar();
      },
      error: (erro: HttpErrorResponse) => {
        if (excluida && erro.status === 409) {
          this.conflitoExclusao.set(excluida);
          return;
        }
        this.erroAcao.set(
          erro.status === 404
            ? 'A categoria não foi encontrada.'
            : 'Não foi possível concluir a ação. Tente novamente.',
        );
      },
    });
  }

  private abrirForm(): void {
    this.formAberto.set(true);
    afterNextRender(() => this.campoNome()?.nativeElement.focus(), { injector: this.injector });
  }

  private focarDepois(alvo: { focus(): void } | null): void {
    afterNextRender(() => alvo?.focus(), { injector: this.injector });
  }
}
