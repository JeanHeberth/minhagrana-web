import proxy from '../../proxy.homologacao.json';
import { environment } from './environment';
import { environment as homologacao } from './environment.homologacao';
import { environment as mobile } from './environment.mobile';
import { environment as mobileIos } from './environment.mobile-ios';

describe('environment', () => {
  it('define apiUrl', () => {
    expect(environment.apiUrl).toBeTruthy();
  });

  it('usa na homologação a base relativa à origem, com o contexto do Tomcat', () => {
    expect(homologacao.apiUrl).toBe('/minhagrana-api/api');
  });

  it('encaminha no ng serve de homologação o contexto da API para o servidor', () => {
    const contexto = Object.keys(proxy)[0];

    expect(homologacao.apiUrl.startsWith(`${contexto}/`)).toBe(true);
    const destino = new URL(proxy[contexto as keyof typeof proxy].target);
    expect(destino.protocol).toBe('http:');
    expect(destino.host).toBe('100.83.72.100:9999');
    expect(destino.pathname).toBe('/');
  });

  it('aponta o Android para o alias do emulador (10.0.2.2)', () => {
    expect(mobile.apiUrl).toBe('http://10.0.2.2:18089/api');
  });

  it('aponta o simulador iOS para o localhost da máquina, não para 10.0.2.2', () => {
    expect(mobileIos.apiUrl).toBe('http://localhost:18089/api');
    expect(mobileIos.production).toBe(false);
  });
});
