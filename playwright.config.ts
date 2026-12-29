import { defineConfig, devices } from '@playwright/test';

/**
 * Testes E2E da web (cards [QA-E2E] do Jira, projeto MG).
 * Pré-requisito: a API no ar (API_BASE_URL, padrão http://localhost:18089) com
 * AUTH_ORIGENS_PERMITIDAS=http://localhost:4200 e AUTH_COOKIE_SEGURO=false.
 * `bash e2e/ambiente/subir-api.sh` sobe a API em container já com essa configuração.
 * O front sobe sozinho com ng serve, ou é reaproveitado se já estiver em E2E_BASE_URL.
 * Exige E2E_SENHA_QA. A massa fixa (qa1 e qa2) é criada com `npm run e2e:massa`.
 */
const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';
const porta = new URL(baseURL).port || '4200';
const channel = process.env['E2E_CHANNEL'];

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env['CI'],
  retries: 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report' }]],
  use: {
    baseURL,
    locale: 'pt-BR',
    timezoneId: 'America/Sao_Paulo',
    // O trace grava o que foi digitado e enviado (inclusive a senha): nunca no CI.
    trace: process.env['CI'] ? 'off' : 'retain-on-failure',
    screenshot: 'only-on-failure',
    ...(channel ? { channel } : {}),
  },
  projects: [
    {
      name: 'desktop-1366',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } },
    },
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
  ],
  webServer: {
    command: `npm start -- --port ${porta}`,
    url: baseURL,
    // No CI o servidor é sempre o do código do próprio PR.
    reuseExistingServer: !process.env['CI'],
    timeout: 180_000,
  },
});
