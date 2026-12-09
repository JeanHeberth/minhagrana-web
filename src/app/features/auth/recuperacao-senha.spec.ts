import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { environment } from '../../../environments/environment';
import { appConfig } from '../../app.config';
import { descartarCabecalho } from '../../testing/descartar-cabecalho';

describe('MG-43 / MG-44 — recuperação de senha', () => {
  const auth = `${environment.apiUrl}/v1/auth`;
  const token = 'token-sintetico';
  const rota = `/redefinir-senha?token=${token}`;
  const senha = 'NovaSenhaSintetica1';
  let harness: RouterTestingHarness;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [...appConfig.providers, provideHttpClientTesting()],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    descartarCabecalho(http);
    http.verify();
  });

  function elemento<T extends HTMLElement>(id: string): T {
    return harness.routeNativeElement!.querySelector<T>(`[data-testid="${id}"]`)!;
  }

  function preencher(id: string, valor: string) {
    const input = elemento<HTMLInputElement>(id);
    input.value = valor;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    harness.detectChanges();
  }

  function clicar(id: string) {
    elemento<HTMLButtonElement>(id).click();
    harness.detectChanges();
  }

  function redefinir() {
    preencher('input-nova-senha', senha);
    preencher('input-confirmar-senha', senha);
    clicar('btn-redefinir-senha');
    return http.expectOne({ method: 'POST', url: `${auth}/redefinir-senha` });
  }

  it.each(['primeiro@example.invalid', 'segundo@example.invalid'])(
    'TS-001 exibe confirmação neutra após HTTP 202 (%s)',
    async (email) => {
      harness = await RouterTestingHarness.create('/esqueci-senha');
      preencher('input-email', email);
      clicar('btn-enviar-link');
      expect(elemento<HTMLButtonElement>('btn-enviar-link').disabled).toBe(true);
      const req = http.expectOne({ method: 'POST', url: `${auth}/recuperar-senha` });
      expect(req.request.body).toEqual({ email });
      req.flush(null, { status: 202, statusText: 'Accepted' });
      harness.detectChanges();
      expect(elemento('aviso-link-enviado').textContent).toContain(
        'Se o e-mail existir, enviaremos um link',
      );
    },
  );

  it('TS-002 navega para login após HTTP 204, foca a confirmação e aceita novo login', async () => {
    harness = await RouterTestingHarness.create(rota);
    const req = redefinir();
    expect(req.request.body).toEqual({ token, novaSenha: senha });
    req.flush(null, { status: 204, statusText: 'No Content' });
    await harness.fixture.whenStable();
    harness.detectChanges();

    const aviso = elemento('aviso-redefinicao-sucesso');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(aviso.textContent?.trim()).toBe(
      'Senha redefinida com sucesso. Entre com sua nova senha.',
    );
    expect(aviso.ownerDocument.activeElement).toBe(aviso);
    preencher('input-email', 'teste@example.invalid');
    preencher('input-senha', senha);
    clicar('btn-entrar');
    const login = http.expectOne({ method: 'POST', url: `${auth}/login` });
    expect(login.request.body.senha).toBe(senha);
    login.flush({ accessToken: 'access-sintetico' });
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('TS-003 oferece novo link se o token estiver inválido, expirado ou usado', async () => {
    harness = await RouterTestingHarness.create(rota);
    redefinir().flush(
      { detail: 'Link inválido ou expirado' },
      { status: 400, statusText: 'Bad Request' },
    );
    harness.detectChanges();
    expect(elemento('aviso-link-invalido').textContent).toContain('Link inválido ou expirado');
    expect(elemento<HTMLAnchorElement>('link-pedir-novo').getAttribute('href')).toBe(
      '/esqueci-senha',
    );
  });

  it('oferece novo link ao abrir a página sem token', async () => {
    harness = await RouterTestingHarness.create('/redefinir-senha');
    expect(elemento('aviso-link-invalido').textContent).toContain('Link inválido ou expirado');
    expect(elemento('btn-redefinir-senha')).toBeNull();
    http.expectNone(`${auth}/redefinir-senha`);
  });

  it('bloqueia senhas inválidas e confirmação divergente', async () => {
    harness = await RouterTestingHarness.create(rota);
    preencher('input-nova-senha', 'abcdefgh');
    preencher('input-confirmar-senha', 'abcdefgh');
    clicar('btn-redefinir-senha');
    expect(elemento('pagina-redefinir-senha').textContent).toContain(
      'Inclua ao menos uma letra e um dígito.',
    );
    preencher('input-nova-senha', senha);
    clicar('btn-redefinir-senha');
    expect(elemento('pagina-redefinir-senha').textContent).toContain('As senhas não coincidem');
    http.expectNone(`${auth}/redefinir-senha`);
  });

  it('mantém a opção de tentar novamente após falha de rede', async () => {
    harness = await RouterTestingHarness.create(rota);
    redefinir().error(new ProgressEvent('error'));
    harness.detectChanges();
    expect(elemento('erro-redefinicao').textContent).toContain('Tente novamente');
    expect(elemento<HTMLButtonElement>('btn-redefinir-senha').disabled).toBe(false);
  });
});
