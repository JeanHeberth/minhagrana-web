import { formatarMoeda, lerMoeda, mascararMoeda } from './moeda';

const nb = (texto: string) => texto.replace(/\u00a0/g, ' ');

describe('MG-51 moeda', () => {
  it('formata em reais com duas casas', () => {
    expect(nb(formatarMoeda(1500))).toBe('R$ 1.500,00');
    expect(nb(formatarMoeda(-12.5))).toBe('-R$ 12,50');
  });

  it('mascara a digitação em centavos', () => {
    expect(nb(mascararMoeda('1'))).toBe('R$ 0,01');
    expect(nb(mascararMoeda('R$ 0,015'))).toBe('R$ 0,15');
    expect(nb(mascararMoeda('150050'))).toBe('R$ 1.500,50');
    expect(mascararMoeda('abc')).toBe('');
  });

  it('aceita saldo negativo (cartão de crédito)', () => {
    expect(nb(mascararMoeda('-2500'))).toBe('-R$ 25,00');
  });

  it('lê o texto mascarado como número', () => {
    expect(lerMoeda('R$ 1.500,50')).toBe(1500.5);
    expect(lerMoeda('-R$ 25,00')).toBe(-25);
    expect(lerMoeda('')).toBeNull();
  });
});
