import { HttpTestingController } from '@angular/common/http/testing';

/**
 * O cabeçalho do shell consulta /usuarios/me (MG-47) e o dashboard (rota /) consulta
 * /dashboard e /contas (MG-87); estes testes não cobrem essas chamadas.
 */
export function descartarCabecalho(http: HttpTestingController): void {
  http.match(
    (r) =>
      r.method === 'GET' &&
      (r.url.endsWith('/v1/usuarios/me') ||
        r.url.endsWith('/v1/dashboard') ||
        r.url.endsWith('/v1/contas')),
  );
}
