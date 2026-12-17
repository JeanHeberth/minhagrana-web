import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';
import { Lancamento } from '../lancamentos/lancamentos-service';
import { Orcamento } from '../orcamentos/orcamentos-service';

export interface DespesaPorCategoria {
  categoria: { id: string; nome: string };
  valor: number;
  percentual: number;
}

/** Resposta de GET /dashboard (HU-17). */
export interface Dashboard {
  mes: string;
  /** Saldo atual das contas não arquivadas; não depende do mês. */
  saldoTotal: number;
  receitas: number;
  despesas: number;
  resultado: number;
  despesasPorCategoria: DespesaPorCategoria[];
  ultimosLancamentos: Lancamento[];
  alertas: Orcamento[];
}

@Injectable({ providedIn: 'root' })
export class DashboardService {
  private readonly http = inject(HttpClient);

  obter(mes: string): Observable<Dashboard> {
    return this.http.get<Dashboard>(`${apiV1Url}/dashboard`, { params: { mes } });
  }
}
