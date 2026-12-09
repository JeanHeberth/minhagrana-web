import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { routes } from '../../app.routes';

describe('MG-35 / T02 Cadastro', () => {
  const dados = { nome: 'Pessoa Exemplo', email: 'Cadastro@example.test', senha: 'Senha123' };
  const url =
    new URL(environment.apiUrl, 'http://localhost').pathname === '/api'
      ? environment.apiUrl + '/v1/auth/cadastro'
      : environment.apiUrl + '/api/v1/auth/cadastro';
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [provideRouter(routes), provideHttpClient(), provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
    harness = await RouterTestingHarness.create('/cadastro');
  });

  afterEach(() => http.verify());

  function elemento<T extends HTMLElement>(id: string): T {
    const resultado = harness.routeNativeElement?.querySelector<T>(`[data-testid="${id}"]`);
    if (!resultado) throw new Error(`Elemento ausente: ${id}`);
    return resultado;
  }

  function preencher(id: string, valor: string) {
    const campo = elemento<HTMLInputElement>(id);
    campo.value = valor;
    campo.dispatchEvent(new Event('input'));
    campo.dispatchEvent(new Event('blur'));
    harness.detectChanges();
  }

  function preencherCadastro(senha = dados.senha) {
    preencher('input-nome', dados.nome);
    preencher('input-email', dados.email);
    preencher('input-senha', senha);
    preencher('input-confirmar-senha', senha);
  }

  function enviar() {
    elemento<HTMLButtonElement>('btn-criar-conta').click();
    harness.detectChanges();
    return http.expectOne({ url, method: 'POST' });
  }

  it('TS-001 envia os três campos uma vez e mostra sucesso no login após 201', async () => {
    preencherCadastro();
    const requisicao = enviar();
    expect(requisicao.request.body).toEqual(dados);
    const botao = elemento<HTMLButtonElement>('btn-criar-conta');
    expect(botao.disabled).toBe(true);
    botao.click();
    http.expectNone(url);
    requisicao.flush({}, { status: 201, statusText: 'Created' });
    await harness.fixture.whenStable();
    harness.detectChanges();
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(elemento('aviso-cadastro-sucesso').textContent).toContain(
      'Conta criada com sucesso. Faça login para continuar.',
    );
  });

  it('TS-002 mostra o conflito no e-mail e permite reenviar após edição', () => {
    preencherCadastro();
    enviar().flush({}, { status: 409, statusText: 'Conflict' });
    harness.detectChanges();
    expect(elemento('erro-email').textContent).toContain('E-mail já cadastrado');
    expect(TestBed.inject(Router).url).toBe('/cadastro');
    expect(document.activeElement).toBe(elemento('input-email'));
    preencher('input-email', 'outro@example.test');
    enviar().flush(null, { status: 500, statusText: 'Server Error' });
    harness.detectChanges();
    expect(elemento('erro-cadastro').textContent).toContain('Tente novamente');
  });

  it('TS-003 bloqueia campos inválidos e confirmação divergente', () => {
    const botao = elemento<HTMLButtonElement>('btn-criar-conta');
    expect(botao.disabled).toBe(true);
    preencherCadastro('abcdefgh');
    expect(elemento('erro-senha').textContent).toContain('letra e um dígito');
    expect(botao.disabled).toBe(true);
    preencherCadastro();
    preencher('input-confirmar-senha', 'Senha124');
    expect(elemento('erro-confirmar-senha').textContent).toContain('As senhas não coincidem');
    expect(botao.disabled).toBe(true);
    botao.click();
    http.expectNone(url);
  });

  it.each([
    ['input-senha', 'btn-alternar-senha'],
    ['input-confirmar-senha', 'btn-alternar-confirmacao'],
  ])('TS-004 alterna a máscara de %s', (input, toggle) => {
    const campo = elemento<HTMLInputElement>(input);
    const botao = elemento<HTMLButtonElement>(toggle);
    expect(campo.type).toBe('password');
    botao.click();
    harness.detectChanges();
    expect(campo.type).toBe('text');
    botao.click();
    harness.detectChanges();
    expect(campo.type).toBe('password');
  });

  it('associa os erros do 400 aos campos conhecidos', () => {
    preencherCadastro();
    enviar().flush(
      {
        erros: [
          { campo: 'nome', mensagem: 'Detalhe do nome' },
          { campo: 'senha', mensagem: 'Detalhe da senha' },
        ],
      },
      { status: 400, statusText: 'Bad Request' },
    );
    harness.detectChanges();
    expect(elemento('erro-nome').textContent).toContain('Detalhe do nome');
    expect(elemento('erro-senha').textContent).toContain('Detalhe da senha');
  });

  it.each([
    [{ detail: 'A senha excede 72 bytes em UTF-8.' }, 'A senha excede 72 bytes em UTF-8.'],
    [{ erros: [{ campo: 'desconhecido', mensagem: 'Erro' }] }, 'Revise os dados do cadastro.'],
  ])('mostra erro geral no 400 sem campo mapeável', (corpo, mensagem) => {
    preencherCadastro('Senha123' + 'á'.repeat(35));
    enviar().flush(corpo, { status: 400, statusText: 'Bad Request' });
    harness.detectChanges();
    expect(elemento('erro-cadastro').textContent).toContain(mensagem);
    expect(TestBed.inject(Router).url).toBe('/cadastro');
  });

  it('valida espaços no nome, formato e tamanho do e-mail e comprimentos da senha', () => {
    preencherCadastro();
    preencher('input-nome', '   ');
    expect(elemento('erro-nome').textContent).toContain('Informe o nome');
    preencher('input-nome', 'A');
    expect(elemento('erro-nome').textContent).toContain('2 a 100');
    preencher('input-nome', 'A'.repeat(101));
    expect(elemento('erro-nome').textContent).toContain('2 a 100');
    preencher('input-email', 'invalido');
    expect(elemento('erro-email').textContent).toContain('e-mail válido');
    preencher('input-email', 'a'.repeat(250) + '@example.test');
    expect(elemento('erro-email').textContent).toContain('254');
    preencher('input-senha', 'Senha12');
    expect(elemento('erro-senha').textContent).toContain('8 a 64');
    preencher('input-senha', 'Senha123' + 'a'.repeat(57));
    expect(elemento('erro-senha').textContent).toContain('8 a 64');
  });
});
