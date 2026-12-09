import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface DadosCadastro {
  nome: string;
  email: string;
  senha: string;
}

@Injectable({ providedIn: 'root' })
export class CadastroApi {
  private readonly http = inject(HttpClient);

  cadastrar(dados: DadosCadastro) {
    return this.http.post<unknown>(`${environment.apiUrl}/v1/auth/cadastro`, dados, {
      observe: 'response',
    });
  }
}
