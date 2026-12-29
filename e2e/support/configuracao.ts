/**
 * Configuração do E2E vinda do ambiente. No CI os valores sensíveis chegam dos GitHub Secrets.
 * Também é carregada direto pelo Node (preparar-massa.ts), sem transpilador.
 */

/** Raiz da API sem /api/v1, como http://localhost:18089. */
export function apiBaseUrl(env: NodeJS.ProcessEnv = process.env): string {
  return env['API_BASE_URL'] || 'http://localhost:18089';
}

/** Senha dos usuários sintéticos. Obrigatória e sem valor padrão no código. */
export function senhaQa(env: NodeJS.ProcessEnv = process.env): string {
  const senha = env['E2E_SENHA_QA'];
  if (!senha?.trim()) {
    throw new Error(
      'Configuração obrigatória ausente: E2E_SENHA_QA (senha dos usuários sintéticos do E2E). ' +
        'No CI ela vem do GitHub Secret de mesmo nome; localmente, exporte a variável.',
    );
  }
  return senha;
}
