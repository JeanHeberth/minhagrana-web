import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export type StatusOrcamento = 'OK' | 'ATENCAO' | 'ESTOURADO';

/** Rótulos do selo de status, iguais em Orçamentos e no Dashboard (o status não depende só da cor). */
export const ROTULO_STATUS: Record<StatusOrcamento, string> = {
  OK: 'OK',
  ATENCAO: 'ATENÇÃO',
  ESTOURADO: 'ESTOURADO',
};

export interface Orcamento {
  id: string;
  categoria: { id: string; nome: string };
  /** Mês no formato AAAA-MM. */
  mes: string;
  valorLimite: number;
  gasto: number;
  percentual: number;
  status: StatusOrcamento;
}

export interface OrcamentoRequest {
  categoriaId: string;
  mes: string;
  valorLimite: number;
}

const url = `${apiV1Url}/orcamentos`;

@Injectable({ providedIn: 'root' })
export class OrcamentosService {
  private readonly http = inject(HttpClient);

  listar(mes: string): Observable<Orcamento[]> {
    return this.http.get<Orcamento[]>(url, { params: { mes } });
  }

  criar(orcamento: OrcamentoRequest): Observable<Orcamento> {
    return this.http.post<Orcamento>(url, orcamento);
  }

  /** Só o limite muda; mês e categoria ficam como foram criados. */
  editar(id: string, valorLimite: number): Observable<Orcamento> {
    return this.http.put<Orcamento>(`${url}/${id}`, { valorLimite });
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${url}/${id}`);
  }

  copiar(de: string, para: string): Observable<Orcamento[]> {
    return this.http.post<Orcamento[]>(`${url}/copiar`, null, { params: { de, para } });
  }
}
