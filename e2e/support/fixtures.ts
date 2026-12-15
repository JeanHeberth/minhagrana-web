import { test as base } from '@playwright/test';
import { ContasPage } from '../pages/contas-page';
import { LancamentosPage } from '../pages/lancamentos-page';
import { LoginPage } from '../pages/login-page';
import { ApiQa } from './api-qa';

interface Fixtures {
  api: ApiQa;
  contasPage: ContasPage;
  lancamentosPage: LancamentosPage;
}

/** Cada teste ganha um usuário sintético próprio, removido ao final. */
export const test = base.extend<Fixtures>({
  api: async ({ request }, use) => {
    const api = await ApiQa.novoUsuario(request);
    await use(api);
    await api.excluirUsuario();
  },
  contasPage: async ({ page, api }, use) => {
    await new LoginPage(page).entrar(api.email);
    await use(new ContasPage(page));
  },
  lancamentosPage: async ({ page, api }, use) => {
    await new LoginPage(page).entrar(api.email);
    await use(new LancamentosPage(page));
  },
});

export { expect } from '@playwright/test';
