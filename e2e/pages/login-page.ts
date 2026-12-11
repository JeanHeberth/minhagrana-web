import { Page, expect } from '@playwright/test';
import { senhaQa } from '../support/configuracao';
import { preencherSegredo } from '../support/segredo';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async entrar(email: string, senha = senhaQa()) {
    await this.page.goto('/login');
    await this.page.getByTestId('input-email').fill(email);
    const campoSenha = this.page.getByTestId('input-senha');
    await preencherSegredo(campoSenha, senha);
    try {
      const [resposta] = await Promise.all([
        this.page.waitForResponse((r) => r.url().endsWith('/auth/login'), { timeout: 10_000 }),
        this.page.getByTestId('btn-entrar').click(),
      ]);
      // O retrato da página numa falha (error-context.md) grava o conteúdo dos campos, e é tirado
      // no instante da asserção: com login recusado, o campo é limpo antes dela.
      if (!resposta.ok()) await campoSenha.fill('');
      await expect(this.page).not.toHaveURL(/\/login/);
    } catch (erro) {
      await campoSenha.fill('', { timeout: 1000 }).catch(() => undefined);
      throw erro;
    }
  }
}
