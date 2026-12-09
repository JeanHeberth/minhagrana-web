import { HttpTestingController } from '@angular/common/http/testing';

/** O cabeçalho do shell consulta /usuarios/me (MG-47); estes testes não cobrem essa chamada. */
export function descartarCabecalho(http: HttpTestingController): void {
  http.match((r) => r.method === 'GET' && r.url.endsWith('/v1/usuarios/me'));
}
