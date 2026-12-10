import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { apiV1Url } from '../auth/auth-endpoints';

export type TipoCategoria = 'DESPESA' | 'RECEITA';

export interface Categoria {
  id: string;
  nome: string;
  tipo: TipoCategoria;
  icone?: string;
  cor?: string;
  padrao: boolean;
  ativa: boolean;
}

export interface CategoriaRequest {
  nome: string;
  tipo: TipoCategoria;
  icone?: string;
  cor?: string;
}

const url = `${apiV1Url}/categorias`;

@Injectable({ providedIn: 'root' })
export class CategoriasService {
  private readonly http = inject(HttpClient);

  /** Sem parâmetros a API devolve só as ativas, dos dois tipos. */
  listar(): Observable<Categoria[]> {
    return this.http.get<Categoria[]>(url);
  }

  criar(categoria: CategoriaRequest): Observable<Categoria> {
    return this.http.post<Categoria>(url, categoria);
  }

  editar(id: string, categoria: CategoriaRequest): Observable<Categoria> {
    return this.http.put<Categoria>(`${url}/${id}`, categoria);
  }

  desativar(id: string): Observable<void> {
    return this.http.patch<void>(`${url}/${id}/desativar`, null);
  }

  excluir(id: string): Observable<void> {
    return this.http.delete<void>(`${url}/${id}`);
  }
}
