import { expect, test } from '@playwright/test';
import { API_BASE_URL } from './support/api-qa';

test('MG-128 limpa os campos e os erros de validação após trocar a senha', async ({
  page,
  baseURL,
}) => {
  // Valores fictícios: a API é simulada neste teste.
  const senhaAnterior = 'SenhaSimulada@1';
  const novaSenha = 'NovaSenhaSimulada@1';
  const rotasApi = (url: URL, caminho: string) =>
    url.href === `${API_BASE_URL}/api/v1${caminho}` ||
    url.href === new URL(`/api/v1${caminho}`, baseURL).href;

  // A regressão é da interface. Simule a API para não alterar uma credencial real.
  await page.route(
    (url) => rotasApi(url, '/auth/refresh'),
    (route) => route.fulfill({ json: { accessToken: 'token-sintetico' } }),
  );
  await page.route(
    (url) => rotasApi(url, '/usuarios/me'),
    (route) =>
      route.fulfill({
        json: {
          id: 'qa-perfil',
          nome: 'Pessoa QA',
          email: 'perfil@example.test',
          criadoEm: '2026-12-10T00:00:00Z',
        },
      }),
  );
  await page.route(
    (url) => rotasApi(url, '/usuarios/me/senha'),
    (route) => route.fulfill({ status: 204 }),
  );

  await page.goto('/perfil');
  const senhaAtual = page.getByTestId('input-senha-atual');
  const novaSenhaInput = page.getByTestId('input-nova-senha');
  const confirmarSenha = page.getByTestId('input-confirmar-senha');
  await expect(senhaAtual).toHaveAccessibleName('Senha atual');
  await expect(novaSenhaInput).toHaveAccessibleName('Nova senha');
  await expect(confirmarSenha).toHaveAccessibleName('Confirmar nova senha');
  await senhaAtual.fill(senhaAnterior);
  await novaSenhaInput.fill(novaSenha);
  await confirmarSenha.fill(novaSenha);

  await confirmarSenha.press('Tab');
  const trocarSenha = page.getByTestId('btn-trocar-senha');
  await expect(trocarSenha).toBeFocused();
  const [troca] = await Promise.all([
    page.waitForResponse(
      (resposta) =>
        rotasApi(new URL(resposta.url()), '/usuarios/me/senha') &&
        resposta.request().method() === 'PUT',
    ),
    trocarSenha.press('Enter'),
  ]);
  expect(troca.status()).toBe(204);
  expect(troca.request().postDataJSON()).toEqual({ senhaAtual: senhaAnterior, novaSenha });

  const sucesso = page.getByTestId('sucesso-senha');
  await expect(sucesso).toHaveRole('status');
  await expect(sucesso).toHaveText('Senha alterada com sucesso.');
  for (const campo of [senhaAtual, novaSenhaInput, confirmarSenha]) {
    await expect(campo).toHaveValue('');
    await expect(campo).not.toHaveAttribute('aria-invalid', 'true');
  }
  for (const mensagem of [
    'Informe a senha atual.',
    'Informe a nova senha.',
    'Confirme a nova senha.',
  ]) {
    await expect(page.getByText(mensagem, { exact: true })).toBeHidden();
  }
});
