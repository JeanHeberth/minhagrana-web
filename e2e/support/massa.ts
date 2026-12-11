/**
 * Massa sintética do smoke do MG-30: os usuários qa1 e qa2. Pode rodar quantas vezes for preciso;
 * quem já existe é reaproveitado, desde que o login com a senha configurada funcione.
 * Nenhuma mensagem inclui a senha nem o corpo das respostas da API.
 */
import { setTimeout } from 'node:timers/promises';

import { apiBaseUrl, senhaQa } from './configuracao.ts';

export const USUARIOS_MASSA = [
  { nome: 'QA Um', email: 'qa1@minhagrana.test' },
  { nome: 'QA Dois', email: 'qa2@minhagrana.test' },
] as const;

export interface UsuarioPreparado {
  email: string;
  situacao: 'criado' | 'existente';
}

export async function prepararMassa(
  env: NodeJS.ProcessEnv = process.env,
): Promise<UsuarioPreparado[]> {
  const senha = senhaQa(env);
  const base = apiBaseUrl(env);

  const chamar = async (rota: string, corpo: object): Promise<number> => {
    try {
      const resposta = await fetch(`${base}/api/v1/auth/${rota}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(corpo),
        signal: AbortSignal.timeout(30_000),
      });
      await resposta.body?.cancel();
      return resposta.status;
    } catch {
      throw new Error(`API inacessível: confira API_BASE_URL (${base}) e se a API está no ar.`);
    }
  };

  // A API pode responder 5xx quando dois preparos mexem na mesma conta ao mesmo tempo.
  const enviar = async (rota: string, corpo: object): Promise<number> => {
    let status = await chamar(rota, corpo);
    for (let tentativa = 1; tentativa < 3 && status >= 500; tentativa++) {
      await setTimeout(500 * tentativa);
      status = await chamar(rota, corpo);
    }
    return status;
  };

  const preparados: UsuarioPreparado[] = [];
  for (const { nome, email } of USUARIOS_MASSA) {
    const cadastro = await enviar('cadastro', { nome, email, senha });
    if (cadastro === 400) {
      throw new Error(
        `Cadastro de ${email} recusado (HTTP 400): E2E_SENHA_QA precisa de 8 a 64 caracteres, ` +
          'com letra e número.',
      );
    }
    if (cadastro !== 201 && cadastro !== 409) {
      throw new Error(`Cadastro de ${email} falhou com HTTP ${cadastro}.`);
    }

    // Senha recusada não é repetida: cinco erros seguidos bloqueiam a conta por 15 minutos (RN16).
    const login = await enviar('login', { email, senha });
    if (login === 401) {
      throw new Error(
        `${email} já existe com outra senha: recrie o ambiente ou use a E2E_SENHA_QA original.`,
      );
    }
    if (login === 429) {
      throw new Error(`${email} está bloqueado por tentativas de login: aguarde 15 minutos.`);
    }
    if (login !== 200) {
      throw new Error(`Login de ${email} falhou com HTTP ${login}.`);
    }

    preparados.push({ email, situacao: cadastro === 201 ? 'criado' : 'existente' });
  }
  return preparados;
}
