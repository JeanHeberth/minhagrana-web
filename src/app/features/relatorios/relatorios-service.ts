import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export type TipoRelatorio = 'DESPESA' | 'RECEITA';

export interface ItemRelatorioCategoria {
  categoria: { id: string; nome: string };
  valor: number;
  percentual: number;
}

/** Resposta de GET /relatorios/categorias (HU-18). */
export interface RelatorioCategorias {
  inicio: string;
  fim: string;
  tipo: TipoRelatorio;
  total: number;
  itens: ItemRelatorioCategoria[];
}

export interface MesEvolucao {
  mes: string;
  receitas: number;
  despesas: number;
  resultado: number;
}

/** Resposta de GET /relatorios/evolucao (HU-18). */
export interface RelatorioEvolucao {
  meses: MesEvolucao[];
}

export interface ArquivoCsv {
  blob: Blob;
  nome: string;
}

/** Nome do arquivo conforme o contrato: um mês só ou o período inteiro quando cruza meses. */
export function nomeArquivoCsv(inicio: string, fim: string): string {
  return inicio.slice(0, 7) === fim.slice(0, 7)
    ? `lancamentos-${inicio.slice(0, 7)}.csv`
    : `lancamentos-${inicio}_${fim}.csv`;
}

function nomeDoCabecalho(disposicao: string | null): string | null {
  const achado = /filename="?([^";]+)"?/i.exec(disposicao ?? '');
  return achado ? achado[1] : null;
}

@Injectable({ providedIn: 'root' })
export class RelatoriosService {
  private readonly http = inject(HttpClient);

  categorias(inicio: string, fim: string, tipo: TipoRelatorio): Observable<RelatorioCategorias> {
    return this.http.get<RelatorioCategorias>(`${apiV1Url}/relatorios/categorias`, {
      params: { inicio, fim, tipo },
    });
  }

  evolucao(meses: 6 | 12): Observable<RelatorioEvolucao> {
    return this.http.get<RelatorioEvolucao>(`${apiV1Url}/relatorios/evolucao`, {
      params: { meses },
    });
  }

  /**
   * Baixa o CSV do período. O nome vem do Content-Disposition quando o navegador o expõe
   * (CORS); senão segue a mesma regra do contrato.
   */
  exportarCsv(inicio: string, fim: string): Observable<ArquivoCsv> {
    return this.http
      .get(`${apiV1Url}/relatorios/lancamentos.csv`, {
        params: { inicio, fim },
        responseType: 'blob',
        observe: 'response',
      })
      .pipe(
        map((resposta: HttpResponse<Blob>) => ({
          blob: resposta.body ?? new Blob([]),
          nome:
            nomeDoCabecalho(resposta.headers.get('Content-Disposition')) ??
            nomeArquivoCsv(inicio, fim),
        })),
      );
  }
}
