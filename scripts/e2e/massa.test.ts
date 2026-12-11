/** MG-106: massa sintética do E2E. Roda com `npm run test:massa`, sem API real. */
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { senhaQa } from '../../e2e/support/configuracao.ts';
import { prepararMassa } from '../../e2e/support/massa.ts';

// Valor gerado a cada execução: se aparecer numa saída, foi vazamento.
const SENHA = `canario-${Math.random().toString(36).slice(2)}-1a`;
const EMAILS = ['qa1@minhagrana.test', 'qa2@minhagrana.test'];

interface Chamada {
  caminho: string;
  corpo: Record<string, string>;
}

interface ApiFalsa {
  url: string;
  chamadas: Chamada[];
}

const servidores: ReturnType<typeof createServer>[] = [];

afterEach(() => {
  for (const servidor of servidores.splice(0)) servidor.close();
});

async function apiFalsa(responder: (chamada: Chamada) => number): Promise<ApiFalsa> {
  const chamadas: Chamada[] = [];
  const servidor = createServer((req: IncomingMessage, res: ServerResponse) => {
    let texto = '';
    req.on('data', (parte) => (texto += parte));
    req.on('end', () => {
      const chamada = { caminho: req.url ?? '', corpo: JSON.parse(texto) };
      chamadas.push(chamada);
      res.writeHead(responder(chamada), { 'content-type': 'application/json' });
      // Corpo com a senha: o preparo não pode repassar a resposta da API.
      res.end(JSON.stringify({ detail: `recusado ${chamada.corpo['senha']}` }));
    });
  });
  servidores.push(servidor);
  await new Promise<void>((ok) => servidor.listen(0, '127.0.0.1', ok));
  const { port } = servidor.address() as AddressInfo;
  return { url: `http://127.0.0.1:${port}`, chamadas };
}

const ambiente = (url: string): NodeJS.ProcessEnv => ({
  API_BASE_URL: url,
  E2E_SENHA_QA: SENHA,
});

const limpa = (chamada: Chamada) => (chamada.caminho.endsWith('/cadastro') ? 201 : 200);
const repetida = (chamada: Chamada) => (chamada.caminho.endsWith('/cadastro') ? 409 : 200);

async function falha(promessa: Promise<unknown>): Promise<string> {
  try {
    await promessa;
  } catch (erro) {
    return String((erro as Error).message);
  }
  assert.fail('o preparo deveria ter falhado');
}

describe('configuração obrigatória', () => {
  for (const [caso, valor] of [
    ['ausente', undefined],
    ['vazia', ''],
    ['só com espaços', '   '],
  ]) {
    test(`E2E_SENHA_QA ${caso} falha identificando o nome`, () => {
      assert.throws(() => senhaQa({ E2E_SENHA_QA: valor }), /E2E_SENHA_QA/);
    });
  }

  test('sem a senha o preparo falha antes de chamar a API', async () => {
    const api = await apiFalsa(limpa);

    const mensagem = await falha(prepararMassa({ API_BASE_URL: api.url }));

    assert.match(mensagem, /E2E_SENHA_QA/);
    assert.equal(api.chamadas.length, 0);
  });
});

describe('preparo da massa', () => {
  test('ambiente limpo: cria qa1 e qa2 e confirma o login de cada um', async () => {
    const api = await apiFalsa(limpa);

    const usuarios = await prepararMassa(ambiente(api.url));

    assert.deepEqual(
      usuarios,
      EMAILS.map((email) => ({ email, situacao: 'criado' })),
    );
    assert.deepEqual(
      api.chamadas.map((c) => [c.caminho, c.corpo['email'], c.corpo['senha'] === SENHA]),
      EMAILS.flatMap((email) => [
        ['/api/v1/auth/cadastro', email, true],
        ['/api/v1/auth/login', email, true],
      ]),
    );
  });

  test('repetição: usuário já cadastrado não colide', async () => {
    const api = await apiFalsa(repetida);

    const usuarios = await prepararMassa(ambiente(api.url));

    assert.deepEqual(
      usuarios,
      EMAILS.map((email) => ({ email, situacao: 'existente' })),
    );
  });

  for (const [caso, cadastro, login, esperado] of [
    ['usuário existente com outra senha', 409, 401, /qa1@minhagrana\.test.*outra senha/],
    ['conta bloqueada por tentativas', 409, 429, /bloquead/],
    ['senha recusada pelas regras', 400, 200, /E2E_SENHA_QA/],
    ['erro inesperado da API', 500, 200, /HTTP 500/],
  ] as const) {
    test(`${caso}: falha sem expor a senha e sem insistir`, async () => {
      const api = await apiFalsa((c) => (c.caminho.endsWith('/cadastro') ? cadastro : login));

      const mensagem = await falha(prepararMassa(ambiente(api.url)));

      assert.match(mensagem, esperado);
      assert.ok(!mensagem.includes(SENHA), 'a mensagem expôs a senha');
      assert.ok(api.chamadas.filter((c) => c.caminho.endsWith('/login')).length <= 1);
    });
  }

  test('erro 5xx passageiro (execuções simultâneas): tenta de novo e conclui', async () => {
    let falhas = 1;
    const api = await apiFalsa((c) =>
      c.caminho.endsWith('/login') && falhas-- > 0 ? 500 : repetida(c),
    );

    const usuarios = await prepararMassa(ambiente(api.url));

    assert.deepEqual(
      usuarios.map((u) => u.situacao),
      ['existente', 'existente'],
    );
  });

  test('erro 5xx persistente: desiste após três tentativas', async () => {
    const api = await apiFalsa((c) => (c.caminho.endsWith('/cadastro') ? 409 : 503));

    const mensagem = await falha(prepararMassa(ambiente(api.url)));

    assert.match(mensagem, /HTTP 503/);
    assert.equal(api.chamadas.filter((c) => c.caminho.endsWith('/login')).length, 3);
  });

  test('API fora do ar: falha identificando API_BASE_URL', async () => {
    const mensagem = await falha(prepararMassa(ambiente('http://127.0.0.1:1')));

    assert.match(mensagem, /API_BASE_URL/);
    assert.ok(!mensagem.includes(SENHA), 'a mensagem expôs a senha');
  });
});

describe('comando', () => {
  const comando = fileURLToPath(new URL('../../e2e/support/preparar-massa.ts', import.meta.url));

  const executar = (env: NodeJS.ProcessEnv) =>
    new Promise<{ codigo: number; saida: string }>((ok) => {
      execFile(
        process.execPath,
        [comando],
        { env: { PATH: process.env['PATH'], ...env } },
        (erro, stdout, stderr) =>
          ok({ codigo: erro ? Number(erro.code ?? 1) : 0, saida: stdout + stderr }),
      );
    });

  test('sem a senha sai com erro e diz qual configuração falta', async () => {
    const { codigo, saida } = await executar({ API_BASE_URL: 'http://127.0.0.1:1' });

    assert.equal(codigo, 1);
    assert.match(saida, /E2E_SENHA_QA/);
  });

  test('com sucesso informa os usuários e não imprime a senha', async () => {
    const api = await apiFalsa(limpa);

    const { codigo, saida } = await executar(ambiente(api.url));

    assert.equal(codigo, 0);
    for (const email of EMAILS) assert.ok(saida.includes(email), `faltou ${email} na saída`);
    assert.ok(!saida.includes(SENHA), 'a saída expôs a senha');
  });
});
