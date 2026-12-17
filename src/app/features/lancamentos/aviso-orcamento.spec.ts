import { TestBed } from '@angular/core/testing';
import { MatSnackBar } from '@angular/material/snack-bar';
import {
  COR_ATENCAO,
  COR_ESTOURADO,
  COR_TEXTO_ATENCAO,
  COR_TEXTO_ESTOURADO,
  abrirAvisoOrcamento,
  razaoContraste,
} from './aviso-orcamento';

describe('aviso de orçamento (MG-168)', () => {
  afterEach(() => TestBed.inject(MatSnackBar).dismiss());

  it('razaoContraste calcula o valor de referência WCAG', () => {
    expect(razaoContraste('#000000', '#ffffff')).toBeCloseTo(21, 1);
    expect(razaoContraste('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
  });

  it('o texto do botão Fechar tem contraste mínimo de 4,5:1 nos dois estados', () => {
    expect(razaoContraste(COR_TEXTO_ESTOURADO, COR_ESTOURADO)).toBeGreaterThanOrEqual(4.5);
    expect(razaoContraste(COR_TEXTO_ATENCAO, COR_ATENCAO)).toBeGreaterThanOrEqual(4.5);
  });

  it('o estilo define a cor do botão Fechar clara no estourado e escura na atenção', () => {
    abrirAvisoOrcamento(TestBed.inject(MatSnackBar), {
      categoria: 'Mercado',
      percentual: 100,
      status: 'ESTOURADO',
    } as never);
    const css = Array.from(document.head.querySelectorAll('style'))
      .map((s) => s.textContent)
      .join('\n');
    expect(css).toMatch(
      /aviso-orcamento-estourado\s*\{[^}]*--mat-button-text-label-text-color:\s*#fff/,
    );
    expect(css).toMatch(
      /aviso-orcamento-atencao\s*\{[^}]*--mat-button-text-label-text-color:\s*#1f1300/,
    );
  });

  it('em celular o aviso reserva espaço para a barra de navegação inferior (71 px)', () => {
    abrirAvisoOrcamento(TestBed.inject(MatSnackBar), {
      categoria: 'Mercado',
      percentual: 90,
      status: 'ATENCAO',
    } as never);
    const css = Array.from(document.head.querySelectorAll('style'))
      .map((s) => s.textContent)
      .join('\n');
    expect(css).toMatch(/max-width:\s*600px[\s\S]*margin-bottom:\s*calc\(79px/);
  });

  it('MG-172: com o aviso aberto em celular, o painel do overlay não captura toques sobre a barra inferior', () => {
    abrirAvisoOrcamento(TestBed.inject(MatSnackBar), {
      categoria: 'Mercado',
      percentual: 120,
      status: 'ESTOURADO',
    } as never);
    const pane = document.querySelector('.cdk-overlay-pane.mat-mdc-snack-bar-handset');
    const container = document.querySelector(
      '.mat-mdc-snack-bar-container.aviso-orcamento-estourado',
    );
    // O Karma/Vitest do projeto roda em janela larga: a regra de celular só vale em max-width 600px.
    const css = Array.from(document.head.querySelectorAll('style'))
      .map((s) => s.textContent)
      .join('\n');
    expect(css).toMatch(
      /max-width:\s*600px[\s\S]*\.cdk-overlay-pane\.mat-mdc-snack-bar-handset:has\([^)]*\)\s*\{[^}]*pointer-events:\s*none/,
    );
    expect(css).toMatch(/aviso-orcamento-estourado\s*\{[^}]*pointer-events:\s*auto/);
    expect(container).not.toBeNull();
    if (pane && window.innerWidth <= 600) {
      expect(getComputedStyle(pane).pointerEvents).toBe('none');
      expect(getComputedStyle(container as Element).pointerEvents).toBe('auto');
    }
  });
});
