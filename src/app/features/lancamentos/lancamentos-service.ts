import { HttpClient, HttpParams } from '@angular/common/http';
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
  transferenciaId?: string | null;
  parcelamento?: { id: string; numero: number; total: number } | null;
  alertaOrcamento?: AlertaOrcamento;
}

export interface TotaisLancamentos {
  receitas: number;
  despesas: number;
  resultado: number;
}

export interface PaginaDeLancamentos {
  content: Lancamento[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  /** Somam todo o filtro, não só a página; transferências ficam de fora. */
  totais: TotaisLancamentos;
}

export interface FiltrosLancamentos {
  inicio: string;
  fim: string;
  contaId?: string;
  categoriaId?: string;
  tipo?: TipoLancamento;
  pago?: boolean;
  busca?: string;
  page: number;
  size: number;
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
  /** Só na criação: 2 a 48 parcelas mensais (RN11). */
  parcelas?: number;
}

/** Edição (PUT): o tipo não muda; `observacao: null` limpa o campo e a ausência mantém o valor. */
export interface LancamentoUpdateRequest {
  descricao?: string;
  valor?: number;
  data?: string;
  contaId?: string;
  categoriaId?: string;
  pago?: boolean;
  observacao?: string | null;
}

/** Escopo da exclusão de uma parcela: só ela, ela e as seguintes, ou todas as que restam. */
export type EscopoExclusao = 'ESTA' | 'FUTURAS' | 'TODAS';

const url = `${apiV1Url}/lancamentos`;

@Injectable({ providedIn: 'root' })
export class LancamentosService {
  private readonly http = inject(HttpClient);

  listar(filtros: FiltrosLancamentos): Observable<PaginaDeLancamentos> {
    let params = new HttpParams()
      .set('inicio', filtros.inicio)
      .set('fim', filtros.fim)
      .set('page', filtros.page)
      .set('size', filtros.size);
    if (filtros.contaId) params = params.set('contaId', filtros.contaId);
    if (filtros.categoriaId) params = params.set('categoriaId', filtros.categoriaId);
    if (filtros.tipo) params = params.set('tipo', filtros.tipo);
    if (filtros.pago !== undefined) params = params.set('pago', filtros.pago);
    if (filtros.busca) params = params.set('busca', filtros.busca);
    return this.http.get<PaginaDeLancamentos>(url, { params });
  }

  criar(lancamento: LancamentoRequest): Observable<Lancamento> {
    return this.http.post<Lancamento>(url, lancamento);
  }

  editar(id: string, lancamento: LancamentoUpdateRequest): Observable<Lancamento> {
    return this.http.put<Lancamento>(`${url}/${id}`, lancamento);
  }

  /** Marca como pago; sem corpo a API usa a data do lançamento como data do pagamento. */
  pagar(id: string): Observable<Lancamento> {
    return this.http.patch<Lancamento>(`${url}/${id}/pagar`, {});
  }

  /** O `escopo` só vale para parcelas; sem ele a API assume ESTA. */
  excluir(id: string, escopo?: EscopoExclusao): Observable<void> {
    const params = escopo ? new HttpParams().set('escopo', escopo) : undefined;
    return this.http.delete<void>(`${url}/${id}`, { params });
  }
}
