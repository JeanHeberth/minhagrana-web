import { CurrencyPipe, DatePipe } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { appConfig } from './app.config';

describe('appConfig (pt-BR)', () => {
  it('formata moeda e data em pt-BR', () => {
    TestBed.configureTestingModule({ providers: appConfig.providers });
    const moeda = TestBed.runInInjectionContext(() =>
      new CurrencyPipe('pt-BR').transform(1234.56, 'BRL'),
    );
    expect(moeda?.replace(/\s/g, ' ')).toBe('R$ 1.234,56');
    expect(new DatePipe('pt-BR').transform('2027-01-31T12:00:00', 'shortDate')).toBe('31/01/2027');
  });
});
