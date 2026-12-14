import { BreakpointObserver } from '@angular/cdk/layout';
import { HttpErrorResponse } from '@angular/common/http';
import { AbstractControl, FormGroup } from '@angular/forms';
import { MatDialogConfig } from '@angular/material/dialog';

/** Configuração comum dos diálogos de formulário; em celular ocupam a tela toda. */
export function configDialogoFormulario(
  breakpoints: BreakpointObserver,
  campoFoco: string,
  extra: Partial<MatDialogConfig> = {},
): MatDialogConfig {
  const celular = breakpoints.isMatched('(max-width: 599.98px)');
  return {
    panelClass: 'dialogo-lancamento',
    ...extra,
    autoFocus: `[data-testid="${campoFoco}"]`,
    ...(celular
      ? { width: '100vw', maxWidth: '100vw', height: '100vh', maxHeight: '100vh' }
      : { width: '34rem', maxWidth: '95vw' }),
  };
}

/**
 * Aplica o erro da API ao formulário: 400 com `erros` marca os campos; o resto vira mensagem geral.
 * Devolve `null` quando tudo foi tratado nos campos, ou o texto geral a exibir.
 */
export function mensagemDeErroApi(
  erro: HttpErrorResponse,
  form: FormGroup,
  campos: string[],
  mensagemGeral: string,
): string | null {
  const corpo = erro.error as { detail?: unknown; erros?: { campo: string; mensagem: string }[] };
  const restantes: string[] = [];
  let primeiro: AbstractControl | null = null;
  if (erro.status === 400 && Array.isArray(corpo?.erros)) {
    for (const item of corpo.erros) {
      const controle = campos.includes(item.campo) ? form.get(item.campo) : null;
      if (controle) {
        controle.setErrors({ api: item.mensagem });
        controle.markAsTouched();
        primeiro ??= controle;
      } else {
        restantes.push(item.mensagem);
      }
    }
    if (restantes.length === 0 && primeiro) return null;
  }
  const detalhe = typeof corpo?.detail === 'string' && corpo.detail ? corpo.detail : '';
  return restantes.join(' ') || (erro.status === 0 ? '' : detalhe) || mensagemGeral;
}

/** Texto do erro da API gravado no campo, ou vazio. */
export function erroApiDe(form: FormGroup, campo: string): string {
  const erro = form.get(campo)?.getError('api');
  return typeof erro === 'string' ? erro : '';
}
