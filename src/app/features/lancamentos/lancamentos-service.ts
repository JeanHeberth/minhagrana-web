import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export type TipoLancamento = 'RECEITA' | 'DESPESA';

export interface Referencia {
  id: string;
  nome: string;
}

/** Aviso de orçamento devolvido no 201 (HU-16); a exibição é do FE-14. */
export interface AlertaOrcamento {
  categoria: string;
  percentual: number;
  status: 'ATENCAO' | 'ESTOURADO';
}

export interface Lancamento {
  id: string;
  tipo: TipoLancamento;
  descricao: string;
  valor: number;
  data: string;
  pago: boolean;
  observacao?: string | null;
  conta: Referencia;
  categoria?: Referencia | null;
  alertaOrcamento?: AlertaOrcamento;
}

/** Campos opcionais para a API validar e responder por campo (400). */
export interface LancamentoRequest {
  tipo: TipoLancamento;
  descricao?: string;
  valor?: number;
  data?: string;
  contaId?: string;
  categoriaId?: string;
  pago: boolean;
  observacao?: string | null;
}

const url = `${apiV1Url}/lancamentos`;

@Injectable({ providedIn: 'root' })
export class LancamentosService {
  private readonly http = inject(HttpClient);

  criar(lancamento: LancamentoRequest): Observable<Lancamento> {
    return this.http.post<Lancamento>(url, lancamento);
  }
}
