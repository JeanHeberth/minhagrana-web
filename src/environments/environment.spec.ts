import { environment } from './environment';
import { environment as homologacao } from './environment.homologacao';
import { environment as mobile } from './environment.mobile';
import { environment as mobileIos } from './environment.mobile-ios';

describe('environment', () => {
  it('define apiUrl', () => {
    expect(environment.apiUrl).toBeTruthy();
  });

  it('inclui o contexto do Tomcat na base da API de homologação', () => {
    expect(homologacao.apiUrl).toBe('http://100.83.72.100:9999/minhagrana-api/api');
  });

  it('aponta o Android para o alias do emulador (10.0.2.2)', () => {
    expect(mobile.apiUrl).toBe('http://10.0.2.2:18089/api');
  });

  it('aponta o simulador iOS para o localhost da máquina, não para 10.0.2.2', () => {
    expect(mobileIos.apiUrl).toBe('http://localhost:18089/api');
    expect(mobileIos.production).toBe(false);
  });
});
