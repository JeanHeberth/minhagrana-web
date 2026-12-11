import { Locator } from '@playwright/test';

/**
 * Preenche um campo sensível sem usar fill(): o fill() grava o valor no título do passo,
 * que vai para o relatório HTML e para o log de falha.
 */
export async function preencherSegredo(campo: Locator, valor: string) {
  await campo.evaluate((elemento, texto) => {
    (elemento as HTMLInputElement).value = texto;
    elemento.dispatchEvent(new Event('input', { bubbles: true }));
    elemento.dispatchEvent(new Event('blur'));
  }, valor);
}
