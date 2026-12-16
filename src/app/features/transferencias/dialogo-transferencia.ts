import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatInputModule } from '@angular/material/input';
import { finalize } from 'rxjs';
import { Conta, ContasService } from '../contas/contas-service';
import { lerValorPositivo, mascararValorPositivo } from '../contas/moeda';
import { DATA_MINIMA, dataMaxima, formatarData } from '../lancamentos/dialogo-lancamento';
import {
  configDialogoFormulario,
  erroApiDe,
  mensagemDeErroApi,
} from '../lancamentos/erro-formulario-api';
import {
  Transferencia,
  TransferenciaRequest,
  TransferenciasService,
} from './transferencias-service';

const MENSAGEM_GERAL = 'Não foi possível transferir. Tente novamente.';
const CAMPOS = ['valor', 'contaOrigemId', 'contaDestinoId', 'data', 'descricao'];

/** Abre o diálogo T08; em celular ele ocupa a tela toda. */
export function abrirDialogoTransferencia(dialog: MatDialog, breakpoints: BreakpointObserver) {
  const config = configDialogoFormulario(breakpoints, 'select-origem-transferencia');
  return dialog.open<DialogoTransferencia, void, Transferencia>(DialogoTransferencia, config);
}

@Component({
  selector: 'app-dialogo-transferencia',
  imports: [ReactiveFormsModule, MatButtonModule, MatDialogModule, MatInputModule],
  templateUrl: './dialogo-transferencia.html',
  styleUrl: './dialogo-transferencia.scss',
})
export class DialogoTransferencia {
  private readonly dialogRef =
    inject<MatDialogRef<DialogoTransferencia, Transferencia>>(MatDialogRef);
  private readonly api = inject(TransferenciasService);
  private readonly contasApi = inject(ContasService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly fb = inject(FormBuilder).nonNullable;

  private valorMascarado = '';
  protected readonly minData = DATA_MINIMA;
  protected readonly maxData = dataMaxima();
  protected readonly contas = signal<Conta[]>([]);
  protected readonly carregando = signal(true);
  protected readonly erroCarga = signal(false);
  protected readonly salvando = signal(false);
  protected readonly erroGeral = signal('');

  protected readonly form = this.fb.group({
    valor: [''],
    contaOrigemId: [''],
    contaDestinoId: [''],
    data: [formatarData(new Date())],
    descricao: [''],
  });

  constructor() {
    this.carregarContas();
    for (const campo of CAMPOS) {
      const controle = this.form.get(campo);
      controle?.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(() => {
        if (controle.hasError('api')) controle.setErrors(null);
        this.erroGeral.set('');
      });
    }
  }

  protected carregarContas(): void {
    this.carregando.set(true);
    this.erroCarga.set(false);
    this.contasApi
      .listar(false)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.carregando.set(false)),
      )
      .subscribe({
        next: (contas) => this.contas.set(contas.filter((conta) => !conta.arquivada)),
        error: () => this.erroCarga.set(true),
      });
  }

  protected mascarar(evento: Event): void {
    const campo = evento.target as HTMLInputElement;
    const mascarado = mascararValorPositivo(campo.value, this.valorMascarado);
    this.valorMascarado = mascarado;
    campo.value = mascarado;
    this.form.controls.valor.setValue(mascarado);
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
    const requisicao: TransferenciaRequest = {
      ...(v.contaOrigemId ? { contaOrigemId: v.contaOrigemId } : {}),
      ...(v.contaDestinoId ? { contaDestinoId: v.contaDestinoId } : {}),
      ...(valor !== null ? { valor } : {}),
      ...(v.data ? { data: v.data } : {}),
      ...(v.descricao.trim() ? { descricao: v.descricao.trim() } : {}),
    };
    this.erroGeral.set('');
    this.salvando.set(true);
    this.api
      .criar(requisicao)
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.salvando.set(false)),
      )
      .subscribe({
        next: (transferencia) => this.dialogRef.close(transferencia),
        error: (erro: HttpErrorResponse) => this.tratarErro(erro),
      });
  }

  private tratarErro(erro: HttpErrorResponse): void {
    if (erro.status === 401) {
      // O interceptor já tentou renovar e levou ao login: o diálogo não tem mais o que fazer.
      this.dialogRef.close();
      return;
    }
    const mensagem = mensagemDeErroApi(erro, this.form, CAMPOS, MENSAGEM_GERAL);
    // 422 (mesma conta, conta arquivada) e 404 trazem a mensagem no detail e aparecem no formulário.
    if (mensagem !== null) this.erroGeral.set(mensagem);
  }
}
