import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it } from 'node:test';

import { varrer } from './varrer-segredo.ts';

// Valor fictício, só para este teste.
const env = { E2E_SENHA_QA: 'Ficticia "1" &x' };

function comPasta(teste: (pasta: string) => void) {
  const pasta = mkdtempSync(join(tmpdir(), 'varredura-teste-'));
  try {
    teste(pasta);
  } finally {
    rmSync(pasta, { recursive: true, force: true });
  }
}

describe('varredura do segredo', () => {
  it('aprova arquivos sem o valor', () =>
    comPasta((pasta) => {
      writeFileSync(join(pasta, 'log.txt'), 'nada aqui');
      assert.deepEqual(varrer([pasta], env), { verificados: 1, comSegredo: [] });
    }));

  it('acha o valor em texto, JSON e base64', () =>
    comPasta((pasta) => {
      writeFileSync(join(pasta, 'a.txt'), `senha=${env.E2E_SENHA_QA}`);
      writeFileSync(join(pasta, 'b.json'), JSON.stringify({ senha: env.E2E_SENHA_QA }));
      writeFileSync(join(pasta, 'c.txt'), Buffer.from(env.E2E_SENHA_QA).toString('base64'));
      assert.equal(varrer([pasta], env).comSegredo.length, 3);
    }));

  it('acha o valor dentro dos dados compactados do relatório HTML', () =>
    comPasta((pasta) => {
      writeFileSync(join(pasta, 'passo.json'), `x ${env.E2E_SENHA_QA} y`);
      execFileSync('zip', ['-q', 'dados.zip', 'passo.json'], { cwd: pasta });
      const base64 = readFileSync(join(pasta, 'dados.zip')).toString('base64');
      const relatorio = join(pasta, 'index.html');
      writeFileSync(relatorio, `<template>data:application/zip;base64,${base64}</template>`);
      assert.deepEqual(varrer([relatorio], env).comSegredo, [relatorio]);
    }));
});
