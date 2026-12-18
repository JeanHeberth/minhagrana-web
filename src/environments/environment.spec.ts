import { environment } from './environment';
import { environment as homologacao } from './environment.homologacao';

describe('environment', () => {
  it('define apiUrl', () => {
    expect(environment.apiUrl).toBeTruthy();
  });

  it('inclui o contexto do Tomcat na base da API de homologação', () => {
    expect(homologacao.apiUrl).toBe('http://100.83.72.100:9999/minhagrana-api/api');
  });
});
