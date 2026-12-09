import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { catchError, finalize, map, Observable, of, shareReplay, switchMap, tap } from 'rxjs';
import { environment } from '../../../environments/environment';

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

const authUrl = `${environment.apiUrl}/auth`;
const opcoes = { withCredentials: true };

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly estado = signal<SessaoAtiva | null>(null);
  private renovacao?: Observable<SessaoAtiva>;
  readonly sessao = this.estado.asReadonly();

  entrar(credenciais: Credenciais): Observable<SessaoAtiva> {
    return this.http.post<RespostaSessao>(`${authUrl}/login`, credenciais, opcoes).pipe(
      map(({ accessToken }) => ({ id: Symbol(), accessToken })),
      tap((sessao) => this.estado.set(sessao)),
    );
  }

  renovar(sessaoEnviada: SessaoAtiva): Observable<SessaoAtiva | null> {
    const atual = this.sessao();
    if (atual?.id !== sessaoEnviada.id) return of(null);
    if (atual !== sessaoEnviada) return of(atual);

    this.renovacao ??= this.http.post<RespostaSessao>(`${authUrl}/refresh`, null, opcoes).pipe(
      map(({ accessToken }) => ({ id: atual.id, accessToken })),
      tap((sessao) => {
        if (this.sessao() === atual) this.estado.set(sessao);
      }),
      finalize(() => (this.renovacao = undefined)),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.renovacao;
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
      switchMap(() => this.http.post<void>(`${authUrl}/logout`, null, opcoes)),
    );
  }
}
