import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';
import { Lancamento } from '../lancamentos/lancamentos-service';

/** Campos obrigatórios podem faltar no formulário: a API valida e responde por campo (400). */
export interface TransferenciaRequest {
  contaOrigemId?: string;
  contaDestinoId?: string;
  valor?: number;
  data?: string;
  descricao?: string;
}

export interface Transferencia {
  id: string;
  saida: Lancamento;
  entrada: Lancamento;
}

const url = `${apiV1Url}/transferencias`;

@Injectable({ providedIn: 'root' })
export class TransferenciasService {
  private readonly http = inject(HttpClient);

  criar(transferencia: TransferenciaRequest): Observable<Transferencia> {
    return this.http.post<Transferencia>(url, transferencia);
  }

  /** Exclui os dois lados da transferência (204). */
  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${url}/${id}`);
  }
}
