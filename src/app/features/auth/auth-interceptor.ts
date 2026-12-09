import { DOCUMENT } from '@angular/common';
import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthService, SessaoAtiva } from './auth-service';

function comBearer(requisicao: HttpRequest<unknown>, token: string) {
  return requisicao.clone({ setHeaders: { Authorization: `Bearer ${token}` } });
}

export const authInterceptor: HttpInterceptorFn = (requisicao, next) => {
  const base = inject(DOCUMENT).baseURI;
  const api = new URL(environment.apiUrl, base);
  const destino = new URL(requisicao.url, base);
  const prefixo = api.pathname.replace(/\/$/, '') + '/';
  if (
    destino.origin !== api.origin ||
    !destino.pathname.startsWith(prefixo) ||
    destino.pathname.startsWith(prefixo + 'auth/')
  ) {
    return next(requisicao);
  }

  const auth = inject(AuthService);
  const router = inject(Router);
  const sessao = auth.sessao();
  if (!sessao) return next(requisicao);

  function tratarSessaoInvalida(erro: unknown, sessaoDaRequisicao: SessaoAtiva) {
    if (
      erro instanceof HttpErrorResponse &&
      erro.status === 401 &&
      auth.encerrarLocalmente(sessaoDaRequisicao)
    ) {
      void router.navigate(['/login'], { replaceUrl: true });
    }
    return throwError(() => erro);
  }

  return next(comBearer(requisicao, sessao.accessToken)).pipe(
    catchError((erro: unknown) => {
      if (!(erro instanceof HttpErrorResponse) || erro.status !== 401) {
        return throwError(() => erro);
      }
      return auth.renovar(sessao).pipe(
        catchError((erroRefresh: unknown) => tratarSessaoInvalida(erroRefresh, sessao)),
        switchMap((novaSessao) =>
          novaSessao && novaSessao.id === sessao.id && auth.sessao() === novaSessao
            ? next(comBearer(requisicao, novaSessao.accessToken)).pipe(
                catchError((erroRetry: unknown) => tratarSessaoInvalida(erroRetry, novaSessao)),
              )
            : throwError(() => erro),
        ),
      );
    }),
  );
};
