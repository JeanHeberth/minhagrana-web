import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export type TipoConta = 'CORRENTE' | 'POUPANCA' | 'CARTEIRA' | 'CARTAO_CREDITO' | 'INVESTIMENTO';

export const TIPOS_CONTA: readonly { valor: TipoConta; rotulo: string; icone: string }[] = [
  { valor: 'CORRENTE', rotulo: 'Conta corrente', icone: 'account_balance' },
  { valor: 'POUPANCA', rotulo: 'Poupança', icone: 'savings' },
  { valor: 'CARTEIRA', rotulo: 'Carteira', icone: 'account_balance_wallet' },
  { valor: 'CARTAO_CREDITO', rotulo: 'Cartão de crédito', icone: 'credit_card' },
  { valor: 'INVESTIMENTO', rotulo: 'Investimento', icone: 'trending_up' },
];

export interface Conta {
  id: string;
  nome: string;
  tipo: TipoConta;
  saldoInicial: number;
  saldoAtual: number;
  cor?: string;
  arquivada: boolean;
}

export interface ContaRequest {
  nome: string;
  tipo: TipoConta;
  saldoInicial: number;
  cor?: string;
}

const url = `${apiV1Url}/contas`;

@Injectable({ providedIn: 'root' })
export class ContasService {
  private readonly http = inject(HttpClient);

  listar(incluirArquivadas: boolean): Observable<Conta[]> {
    const params = new HttpParams().set('incluirArquivadas', incluirArquivadas);
    return this.http.get<Conta[]>(url, { params });
  }

  criar(conta: ContaRequest): Observable<Conta> {
    return this.http.post<Conta>(url, conta);
  }

  editar(id: string, conta: ContaRequest): Observable<Conta> {
    return this.http.put<Conta>(`${url}/${id}`, conta);
  }

  arquivar(id: string): Observable<void> {
    return this.http.patch<void>(`${url}/${id}/arquivar`, null);
  }

  desarquivar(id: string): Observable<void> {
    return this.http.patch<void>(`${url}/${id}/desarquivar`, null);
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${url}/${id}`);
  }
}
