import { defineConfig, devices } from '@playwright/test';

/**
 * Testes E2E da web (cards [QA-E2E] do Jira, projeto MG).
 * Pré-requisito: a API no ar (API_BASE_URL, padrão http://localhost:8089) com
 * AUTH_ORIGENS_PERMITIDAS=http://localhost:4200 e AUTH_COOKIE_SEGURO=false.
 * O front sobe sozinho com ng serve, ou é reaproveitado se já estiver em E2E_BASE_URL.
 */
const baseURL = process.env['E2E_BASE_URL'] ?? 'http://localhost:4200';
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
    trace: 'retain-on-failure',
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
    command: 'npm start -- --port 4200',
    url: baseURL,
    reuseExistingServer: true,
    timeout: 180_000,
  },
});
