import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { authUrl } from './auth-endpoints';

export interface DadosCadastro {
  nome: string;
  email: string;
  senha: string;
}

@Injectable({ providedIn: 'root' })
export class CadastroApi {
  private readonly http = inject(HttpClient);

  cadastrar(dados: DadosCadastro) {
    return this.http.post<unknown>(`${authUrl}/cadastro`, dados, {
      observe: 'response',
    });
  }
}
