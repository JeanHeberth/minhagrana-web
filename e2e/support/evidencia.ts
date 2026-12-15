import { Page, TestInfo } from '@playwright/test';
import { appendFileSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const pasta = process.env['E2E_EVIDENCIAS'] ?? join(process.cwd(), 'test-results', 'evidencias');

function carimbo(d = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}`;
}

/**
 * Print da tela como evidência: MG-n_TS-nnn_<caso>_AAAAMMDD-HHMM_<projeto>.png, mais uma linha no
 * index.csv da pasta de evidências (fora do Git, definida em E2E_EVIDENCIAS).
 */
export async function registrarEvidencia(
  page: Page,
  testInfo: TestInfo,
  card: string,
  ts: string,
  caso: string,
  titulo: string,
  resultado = 'PASSOU',
) {
  mkdirSync(pasta, { recursive: true });
  const arquivo = `${card}_${ts}_${caso}_${carimbo()}_${testInfo.project.name}.png`;
  await page.screenshot({ path: join(pasta, arquivo) });
  const indice = join(pasta, 'index.csv');
  if (!existsSync(indice))
    writeFileSync(indice, 'card,cenario,caso,projeto,titulo,resultado,arquivo,data\n');
  appendFileSync(
    indice,
    `${card},${ts},${caso},${testInfo.project.name},"${titulo}",${resultado},${arquivo},${new Date().toISOString()}\n`,
  );
}
