/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// MG-237: não há alvo de teste Swift; estes testes garantem que o contrato do gesto de voltar
// continua no código-fonte nativo. O comportamento é validado no simulador.
describe('MG-237 gesto de voltar no iOS', () => {
  const swift = readFileSync(join(process.cwd(), 'ios/App/App/CapacitorView.swift'), 'utf8');

  it('registra o gesto da borda esquerda quando o app carrega e volta no histórico', () => {
    expect(swift).toContain('gestoVoltar = GestoVoltar(webView)');
    expect(swift).toContain('gesto.edges = .left');
    expect(swift).toContain('webView.goBack()');
  });

  it('não volta no login nem a telas anteriores a ele', () => {
    expect(swift).toContain('webView.url?.path != "/login"');
    expect(swift).toContain('anterioresAoLogin = historico.backList');
    expect(swift).toContain('!anterioresAoLogin.contains(where: { $0 === anterior })');
  });
});
