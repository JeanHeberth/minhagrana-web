import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import {
  catchError,
  finalize,
  map,
  Observable,
  of,
  shareReplay,
  switchMap,
  tap,
  timeout,
  defer,
} from 'rxjs';
import { authUrl } from './auth-endpoints';

interface Credenciais {
  email: string;
  senha: string;
}

export interface SessaoAtiva {
  id: symbol;
  accessToken: string;
}

interface RespostaSessao {
  accessToken: string;
}

const opcoes = { withCredentials: true };
// Corpo JSON vazio: sem corpo, o cliente HTTP nativo do app Android envia form-urlencoded e a API
// responde 415. O refresh token segue no cookie.
const corpoVazio = {};
// Sem limite, API inalcançável (ex.: iOS sem apiUrl válido) deixa o refresh pendurado e a tela em
// branco; com o timeout o estado vira null e o guard leva ao login.
const TEMPO_MAX_RESTAURACAO_MS = 8000;
// Login com API que aceita a conexão e não responde deixaria a tela em "Entrando…" para sempre.
const TEMPO_MAX_LOGIN_MS = 10000;

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  // undefined representa uma recarga que ainda pode recuperar a sessão pelo cookie.
  private readonly estado = signal<SessaoAtiva | null | undefined>(undefined);
  private renovacao?: Observable<SessaoAtiva>;
  private readonly emRestauracao = signal(false);
  readonly sessao = this.estado.asReadonly();
  /** Verdadeiro enquanto a restauração da sessão (recarga/reabertura) aguarda a API (MG-193). */
  readonly restaurando = this.emRestauracao.asReadonly();

  entrar(credenciais: Credenciais): Observable<SessaoAtiva> {
    return this.http.post<RespostaSessao>(`${authUrl}/login`, credenciais, opcoes).pipe(
      timeout(TEMPO_MAX_LOGIN_MS),
      map(({ accessToken }) => ({ id: Symbol(), accessToken })),
      tap((sessao) => this.estado.set(sessao)),
    );
  }

  recuperarSenha(email: string): Observable<HttpResponse<void>> {
    return this.http.post<void>(`${authUrl}/recuperar-senha`, { email }, { observe: 'response' });
  }

  redefinirSenha(token: string, novaSenha: string): Observable<HttpResponse<void>> {
    return this.http
      .post<void>(`${authUrl}/redefinir-senha`, { token, novaSenha }, { observe: 'response' })
      .pipe(
        tap(({ status }) => {
          if (status === 204) this.estado.set(null);
        }),
      );
  }

  restaurar(): Observable<SessaoAtiva | null> {
    const atual = this.sessao();
    if (atual !== undefined) return of(atual);

    return this.rotacionarToken(atual).pipe(catchError(() => of(null)));
  }

  renovar(sessaoEnviada: SessaoAtiva): Observable<SessaoAtiva | null> {
    const atual = this.sessao();
    if (atual?.id !== sessaoEnviada.id) return of(null);
    if (atual !== sessaoEnviada) return of(atual);

    return this.rotacionarToken(atual);
  }

  private rotacionarToken(atual: SessaoAtiva | undefined): Observable<SessaoAtiva> {
    this.renovacao ??= defer(() => {
      if (atual === undefined) this.emRestauracao.set(true);
      return this.http.post<RespostaSessao>(`${authUrl}/refresh`, corpoVazio, opcoes);
    }).pipe(
      timeout(TEMPO_MAX_RESTAURACAO_MS),
      map(({ accessToken }) => ({ id: atual?.id ?? Symbol(), accessToken })),
      tap({
        next: (sessao) => {
          if (this.sessao() === atual) this.estado.set(sessao);
        },
        error: () => {
          if (atual === undefined && this.sessao() === undefined) this.estado.set(null);
        },
      }),
      finalize(() => {
        this.renovacao = undefined;
        this.emRestauracao.set(false);
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.renovacao;
  }

  /** Troca só o access token, mantendo a identidade da sessão (troca de senha, MG-101). */
  atualizarToken(accessToken: string): void {
    const atual = this.sessao();
    if (atual) this.estado.set({ id: atual.id, accessToken });
  }

  /** Descarta a sessão local sem chamar o servidor (conta excluída). */
  descartarSessao(): void {
    this.estado.set(null);
  }

  encerrarLocalmente(sessao: SessaoAtiva): boolean {
    if (this.sessao() !== sessao) return false;
    this.estado.set(null);
    return true;
  }

  sair(): Observable<void> {
    this.estado.set(null);
    // Se houver rotação em andamento, revoga o cookie resultante dela.
    const rotacao: Observable<SessaoAtiva | null> = this.renovacao ?? of(null);
    return rotacao.pipe(
      catchError(() => of(null)),
      switchMap(() => this.http.post<void>(`${authUrl}/logout`, corpoVazio, opcoes)),
    );
  }
}
