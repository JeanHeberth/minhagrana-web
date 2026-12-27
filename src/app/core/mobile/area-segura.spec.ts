/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

// MG-184: o jsdom não calcula env(); estes testes garantem que o contrato (meta viewport,
// variáveis de área segura e uso nos elementos fixos) continua no código-fonte.
const raiz = process.cwd();
const ler = (caminho: string) => readFileSync(join(raiz, caminho), 'utf8');

describe('MG-184 área segura do iOS', () => {
  it('index.html usa viewport-fit=cover mantendo largura e escala', () => {
    const meta = /<meta\s+name="viewport"\s+content="([^"]*)"/.exec(ler('src/index.html'))?.[1];
    expect(meta).toContain('width=device-width');
    expect(meta).toContain('initial-scale=1');
    expect(meta).toContain('viewport-fit=cover');
  });

  it('styles.scss define as quatro variáveis de área segura com fallback 0px', () => {
    const css = ler('src/styles.scss');
    for (const lado of ['top', 'right', 'bottom', 'left']) {
      expect(css).toContain(`--safe-${lado}: env(safe-area-inset-${lado}, 0px)`);
    }
  });

  it('navegação inferior cobre o home indicator e o botão flutuante sobe com ele', () => {
    const css = ler('src/app/core/layout/navegacao-inferior.scss');
    expect(css).toContain('height: calc(71px + var(--safe-bottom))');
    expect(css).toContain('padding: 0 var(--safe-right) var(--safe-bottom) var(--safe-left)');
    expect(css).toContain('bottom: calc(102px + var(--safe-bottom))');
    expect(css).toContain('right: calc(16px + var(--safe-right))');
  });

  it('cabeçalho do celular estende o fundo até o topo e respeita laterais', () => {
    const css = ler('src/app/core/layout/shell.scss');
    expect(css).toContain('calc(52px + var(--safe-top))');
    expect(css).toContain('calc(88px + var(--safe-top))');
    expect(css).toContain('calc(16px + var(--safe-left))');
    expect(css).toContain('calc(16px + var(--safe-right))');
  });

  it('menu lateral (paisagem) e diálogo em tela cheia usam a área segura', () => {
    expect(ler('src/app/core/layout/menu-lateral.scss')).toContain('var(--safe-left)');
    expect(ler('src/styles.scss')).toContain(
      'padding: var(--safe-top) var(--safe-right) var(--safe-bottom) var(--safe-left)',
    );
  });

  it('nenhum env(safe-area) fica duplicado fora das variáveis e do indicador de restauração', () => {
    const arquivos = [
      'src/app/core/layout/shell.scss',
      'src/app/core/layout/navegacao-inferior.scss',
      'src/app/core/layout/menu-lateral.scss',
      'src/app/features/auth/pagina-cadastro.scss',
      'src/app/features/auth/painel-marca.ts',
      'src/app/features/lancamentos/aviso-orcamento.ts',
    ];
    for (const arquivo of arquivos) expect(ler(arquivo)).not.toContain('env(safe-area');
  });

  it('app iOS declara apenas o tema claro', () => {
    for (const plist of ['ios/App/App/Info.plist', 'ios/App/App/Info-Debug.plist']) {
      expect(ler(plist)).toMatch(/<key>UIUserInterfaceStyle<\/key>\s*<string>Light<\/string>/);
    }
  });
});
