import { HttpClient } from '@angular/common/http';
import { Injectable, inject, signal } from '@angular/core';
import { Observable, finalize, tap } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export interface Usuario {
  id: string;
  nome: string;
  email: string;
  criadoEm: string;
  atualizadoEm?: string;
}

/** Resposta da troca de senha: 204 hoje; 200 com TokenResponse após o MG-101. */
export interface RespostaTrocaSenha {
  accessToken?: string;
}

const url = `${apiV1Url}/usuarios/me`;

@Injectable({ providedIn: 'root' })
export class PerfilService {
  private readonly http = inject(HttpClient);
  private readonly estadoUsuario = signal<Usuario | null>(null);
  private readonly estadoCarregando = signal(false);
  private readonly estadoErro = signal(false);

  readonly usuario = this.estadoUsuario.asReadonly();
  readonly carregando = this.estadoCarregando.asReadonly();
  readonly erro = this.estadoErro.asReadonly();

  /** Carrega o usuário uma vez; chamadas repetidas aproveitam o dado ou a requisição em andamento. */
  garantirCarregado(): void {
    if (this.estadoUsuario() || this.estadoCarregando()) return;
    this.carregar();
  }

  carregar(): void {
    this.estadoCarregando.set(true);
    this.estadoErro.set(false);
    this.http
      .get<Usuario>(url)
      .pipe(finalize(() => this.estadoCarregando.set(false)))
      .subscribe({
        next: (usuario) => this.estadoUsuario.set(usuario),
        error: () => this.estadoErro.set(true),
      });
  }

  atualizarNome(nome: string): Observable<Usuario> {
    return this.http
      .put<Usuario>(url, { nome })
      .pipe(tap((usuario) => this.estadoUsuario.set(usuario)));
  }

  trocarSenha(senhaAtual: string, novaSenha: string): Observable<RespostaTrocaSenha | null> {
    return this.http.put<RespostaTrocaSenha | null>(`${url}/senha`, { senhaAtual, novaSenha });
  }

  excluirConta(senha: string): Observable<void> {
    return this.http
      .delete<void>(url, { body: { senha } })
      .pipe(tap(() => this.estadoUsuario.set(null)));
  }
}
