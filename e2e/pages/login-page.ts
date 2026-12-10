import { Page, expect } from '@playwright/test';
import { SENHA_QA } from '../support/api-qa';

export class LoginPage {
  constructor(private readonly page: Page) {}

  async entrar(email: string, senha = SENHA_QA) {
    await this.page.goto('/login');
    await this.page.getByTestId('input-email').fill(email);
    await this.page.getByTestId('input-senha').fill(senha);
    await this.page.getByTestId('btn-entrar').click();
    await expect(this.page).not.toHaveURL(/\/login/);
  }
}
