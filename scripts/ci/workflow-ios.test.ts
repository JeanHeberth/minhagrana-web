// MG-231: protege o endurecimento do job que assina o app iOS.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const ler = (caminho: string) => readFileSync(new URL(`../../${caminho}`, import.meta.url), 'utf8');

const workflow = ler('.github/workflows/ios.yml');
const acao = ler('.github/actions/preparar-ios/action.yml');
const [, jobIos, jobTestflight] = workflow.split(/^ {2}(?:ios|testflight):$/m);

test('CA1: o checkout do job testflight não persiste credenciais', () => {
  assert.match(jobTestflight, /actions\/checkout@.*\n\s+with:\n\s+persist-credentials: false\n/);
});

test('CA2: toda action externa é fixada por SHA, com a versão em comentário', () => {
  const usos = [...`${workflow}\n${acao}`.matchAll(/^\s*(?:- )?uses: (.+)$/gm)]
    .map(([, uso]) => uso)
    .filter((uso) => !uso.startsWith('./'));
  assert.ok(usos.length > 0);
  for (const uso of usos) {
    assert.match(uso, /^[\w./-]+@[0-9a-f]{40} # v\d+\.\d+\.\d+$/);
  }
});

test('CA3: o cache npm só é ligado no job sem secrets', () => {
  assert.match(jobIos, /cache-npm: 'true'/);
  assert.doesNotMatch(jobTestflight, /cache-npm:|cache:|actions\/cache/);
  assert.match(acao, /cache-npm:\n.*\n\s+default: 'false'/);
  assert.match(acao, /package-manager-cache: false/);
});

test('CA4: a entrega continua só por workflow_dispatch', () => {
  assert.match(jobTestflight, /if: github\.event_name == 'workflow_dispatch'/);
});
