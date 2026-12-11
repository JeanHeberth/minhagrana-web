/**
 * Procura o valor de E2E_SENHA_QA nos arquivos informados (MG-107 / TS-005), inclusive dentro de
 * .zip e dos dados compactados do relatório HTML do Playwright. Nunca imprime o valor.
 * Uso: node scripts/e2e/varrer-segredo.ts <arquivo ou pasta>...
 */
import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { senhaQa } from '../../e2e/support/configuracao.ts';

function formas(senha: string): Buffer[] {
  const variantes = [
    senha,
    JSON.stringify(senha).slice(1, -1),
    encodeURIComponent(senha),
    // Sem o preenchimento "=" do final.
    Buffer.from(senha).toString('base64').split('=')[0],
  ];
  return [...new Set(variantes)].map((v) => Buffer.from(v));
}

function conteudoDoZip(zip: Buffer): Buffer {
  const pasta = mkdtempSync(join(tmpdir(), 'varredura-'));
  try {
    const arquivo = join(pasta, 'dados.zip');
    writeFileSync(arquivo, zip);
    return execFileSync('/usr/bin/unzip', ['-p', arquivo], { maxBuffer: 512 * 1024 * 1024 });
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

function conteudos(caminho: string): Buffer[] {
  const bruto = readFileSync(caminho);
  if (caminho.endsWith('.zip')) return [bruto, conteudoDoZip(bruto)];
  if (!caminho.endsWith('.html')) return [bruto];
  const embutidos = bruto
    .toString('latin1')
    .matchAll(/data:application\/zip;base64,([A-Za-z0-9+/=]+)/g);
  return [bruto, ...[...embutidos].map((m) => conteudoDoZip(Buffer.from(m[1], 'base64')))];
}

function arquivos(caminho: string): string[] {
  if (!statSync(caminho).isDirectory()) return [caminho];
  return readdirSync(caminho).flatMap((nome) => arquivos(join(caminho, nome)));
}

export function varrer(
  caminhos: string[],
  env: NodeJS.ProcessEnv = process.env,
): { verificados: number; comSegredo: string[] } {
  const procuradas = formas(senhaQa(env));
  const todos = caminhos.filter((c) => existsSync(c)).flatMap(arquivos);
  const comSegredo = todos.filter((arquivo) =>
    conteudos(arquivo).some((dados) => procuradas.some((forma) => dados.includes(forma))),
  );
  return { verificados: todos.length, comSegredo };
}

if (import.meta.filename === process.argv[1]) {
  const { verificados, comSegredo } = varrer(process.argv.slice(2));
  if (comSegredo.length) {
    console.error(`::error::Valor de E2E_SENHA_QA encontrado em: ${comSegredo.join(', ')}`);
    process.exitCode = 1;
  } else if (!verificados) {
    console.error('::error::Nenhum arquivo para varrer.');
    process.exitCode = 1;
  } else {
    console.log(`Varredura: ${verificados} arquivos, nenhuma ocorrencia de E2E_SENHA_QA.`);
  }
}
