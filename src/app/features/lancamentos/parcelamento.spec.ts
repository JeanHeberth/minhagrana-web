import { lerParcelas, previaParcelas } from './parcelamento';

describe('MG-75 parcelamento', () => {
  it('lê só inteiros de 2 a 48', () => {
    expect(lerParcelas('2')).toBe(2);
    expect(lerParcelas(48)).toBe(48);
    for (const ruim of ['1', '49', '2.5', '', 'x', null]) expect(lerParcelas(ruim)).toBeNull();
  });

  it('centavos que sobram vão para a última parcela', () => {
    expect(previaParcelas(100, 3)).toEqual({
      parcelas: 3,
      valorParcela: 33.33,
      valorUltima: 33.34,
    });
    expect(previaParcelas(90, 3)).toEqual({ parcelas: 3, valorParcela: 30, valorUltima: 30 });
  });

  it('valor menor que N centavos não tem prévia', () => {
    expect(previaParcelas(0.05, 10)).toBeNull();
    expect(previaParcelas(null, 3)).toBeNull();
    expect(previaParcelas(10, null)).toBeNull();
  });
});
