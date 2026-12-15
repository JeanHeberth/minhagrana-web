import { APIRequestContext, expect } from '@playwright/test';
import { randomInt } from 'node:crypto';
import { apiBaseUrl, senhaQa } from './configuracao';

/** Raiz da API sem /api/v1, como http://localhost:8089. */
export const API_BASE_URL = apiBaseUrl();
const v1 = `${API_BASE_URL}/api/v1`;

export type TipoConta = 'CORRENTE' | 'POUPANCA' | 'CARTEIRA' | 'CARTAO_CREDITO' | 'INVESTIMENTO';

export interface ContaApi {
  id: string;
  nome: string;
  tipo: TipoConta;
  saldoInicial: number;
  saldoAtual: number;
  cor?: string;
  arquivada: boolean;
}

export interface LancamentoApi {
  id: string;
  descricao: string;
  valor: number;
  data: string;
  pago: boolean;
  transferenciaId?: string | null;
  parcelamento?: { id: string; numero: number; total: number } | null;
}

/**
 * Objeto de API usado só para preparar a massa e conferir o resultado pela API.
 * As ações sob teste acontecem pela tela, nos Page Objects.
 */
export class ApiQa {
  private token = '';

  private constructor(
    private readonly request: APIRequestContext,
    readonly email: string,
  ) {}

  /** Cria um usuário sintético (qa-...@minhagrana.test) e entra com ele. */
  static async novoUsuario(request: APIRequestContext): Promise<ApiQa> {
    const sufixo = `${Date.now()}-${randomInt(1e6)}`;
    const api = new ApiQa(request, `qa-e2e-${sufixo}@minhagrana.test`);
    const cadastro = await request.post(`${v1}/auth/cadastro`, {
      data: { nome: 'QA E2E', email: api.email, senha: senhaQa() },
    });
    expect(cadastro.status(), await cadastro.text()).toBe(201);
    const login = await request.post(`${v1}/auth/login`, {
      data: { email: api.email, senha: senhaQa() },
    });
    expect(login.status(), await login.text()).toBe(200);
    api.token = (await login.json()).accessToken;
    return api;
  }

  private get headers() {
    return { authorization: `Bearer ${this.token}` };
  }

  async criarConta(nome: string, saldoInicial: number, tipo: TipoConta = 'CORRENTE') {
    const resposta = await this.request.post(`${v1}/contas`, {
      headers: this.headers,
      data: { nome, tipo, saldoInicial },
    });
    expect(resposta.status(), await resposta.text()).toBe(201);
    return (await resposta.json()) as ContaApi;
  }

  async arquivarConta(id: string) {
    const resposta = await this.request.patch(`${v1}/contas/${id}/arquivar`, {
      headers: this.headers,
    });
    expect(resposta.status()).toBe(204);
  }

  async listarContas(incluirArquivadas = false): Promise<ContaApi[]> {
    const resposta = await this.request.get(`${v1}/contas`, {
      headers: this.headers,
      params: { incluirArquivadas },
    });
    expect(resposta.status()).toBe(200);
    return resposta.json();
  }

  async buscarConta(id: string) {
    return this.request.get(`${v1}/contas/${id}`, { headers: this.headers });
  }

  /** Registra uma despesa paga na conta, para a conta passar a ter lançamentos. */
  async criarDespesa(contaId: string, valor: number) {
    const categorias = await this.request.get(`${v1}/categorias`, { headers: this.headers });
    const categoria = (await categorias.json()).find(
      (c: { tipo: string; ativa: boolean }) => c.tipo === 'DESPESA' && c.ativa,
    );
    const resposta = await this.request.post(`${v1}/lancamentos`, {
      headers: this.headers,
      data: {
        tipo: 'DESPESA',
        descricao: 'Lançamento QA E2E',
        valor,
        data: new Date().toISOString().slice(0, 10),
        contaId,
        categoriaId: categoria.id,
        pago: true,
      },
    });
    expect(resposta.status(), await resposta.text()).toBe(201);
  }

  /** Lançamentos do usuário num intervalo de datas (AAAA-MM-DD), em ordem de data. */
  async listarLancamentos(inicio: string, fim: string): Promise<LancamentoApi[]> {
    const resposta = await this.request.get(`${v1}/lancamentos`, {
      headers: this.headers,
      params: { inicio, fim, size: 100 },
    });
    expect(resposta.status(), await resposta.text()).toBe(200);
    const itens = ((await resposta.json()).content as LancamentoApi[]).slice();
    return itens.sort((a, b) => a.data.localeCompare(b.data));
  }

  /** Registra uma despesa simples (sem parcelas) com a descrição dada. */
  async criarDespesaDescrita(contaId: string, descricao: string, valor: number, data: string) {
    const categorias = await this.request.get(`${v1}/categorias`, { headers: this.headers });
    const categoria = (await categorias.json()).find(
      (c: { tipo: string; ativa: boolean }) => c.tipo === 'DESPESA' && c.ativa,
    );
    const resposta = await this.request.post(`${v1}/lancamentos`, {
      headers: this.headers,
      data: {
        tipo: 'DESPESA',
        descricao,
        valor,
        data,
        contaId,
        categoriaId: categoria.id,
        pago: true,
      },
    });
    expect(resposta.status(), await resposta.text()).toBe(201);
    return (await resposta.json()) as LancamentoApi;
  }

  /** Despesa parcelada (a 1ª parcela na data dada, as demais mês a mês). */
  async criarParcelado(
    contaId: string,
    descricao: string,
    valor: number,
    parcelas: number,
    data: string,
  ) {
    const categorias = await this.request.get(`${v1}/categorias`, { headers: this.headers });
    const categoria = (await categorias.json()).find(
      (c: { tipo: string; ativa: boolean }) => c.tipo === 'DESPESA' && c.ativa,
    );
    const resposta = await this.request.post(`${v1}/lancamentos`, {
      headers: this.headers,
      data: {
        tipo: 'DESPESA',
        descricao,
        valor,
        data,
        contaId,
        categoriaId: categoria.id,
        pago: false,
        parcelas,
      },
    });
    expect(resposta.status(), await resposta.text()).toBe(201);
  }

  /** Transferência entre duas contas, para ter um lançamento do tipo transferência. */
  async criarTransferencia(origemId: string, destinoId: string, valor: number, data: string) {
    const resposta = await this.request.post(`${v1}/transferencias`, {
      headers: this.headers,
      data: {
        contaOrigemId: origemId,
        contaDestinoId: destinoId,
        valor,
        data,
        descricao: 'Transferência QA',
      },
    });
    expect(resposta.status(), await resposta.text()).toBe(201);
  }

  /** Remove o usuário sintético e todos os dados dele (HU-07). */
  async excluirUsuario() {
    await this.request.delete(`${v1}/usuarios/me`, {
      headers: this.headers,
      data: { senha: senhaQa() },
    });
  }
}
