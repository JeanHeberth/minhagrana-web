import { Location } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { registrarBotaoVoltar } from './botao-voltar';

vi.mock('@capacitor/app', () => ({
  App: { addListener: vi.fn(), exitApp: vi.fn() },
}));

describe('registrarBotaoVoltar', () => {
  type Ouvinte = (evento: { canGoBack: boolean }) => void;
  let ouvinte: Ouvinte;
  let voltar: ReturnType<typeof vi.fn>;
  const sair = vi.mocked(App.exitApp);
  let url: string;

  beforeEach(() => {
    url = '/contas';
    voltar = vi.fn();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Router,
          useValue: {
            get url() {
              return url;
            },
          },
        },
        { provide: Location, useValue: { back: voltar } },
      ],
    });
    vi.mocked(App.addListener).mockClear();
    sair.mockClear().mockResolvedValue();
    vi.mocked(App.addListener).mockImplementation(((_: string, fn: Ouvinte) => {
      ouvinte = fn;
      return Promise.resolve({ remove: () => Promise.resolve() });
    }) as never);
  });

  afterEach(() => vi.mocked(Capacitor.isNativePlatform).mockRestore?.());

  function registrar(nativo: boolean): void {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(nativo);
    TestBed.runInInjectionContext(registrarBotaoVoltar);
  }

  it('não registra nada no navegador', () => {
    registrar(false);
    expect(App.addListener).not.toHaveBeenCalled();
  });

  it('volta no histórico fora das telas raiz', () => {
    registrar(true);
    ouvinte({ canGoBack: true });
    expect(voltar).toHaveBeenCalled();
    expect(sair).not.toHaveBeenCalled();
  });

  it.each(['/', '/login', '/?x=1'])('fecha o app na tela raiz %s', (rota) => {
    url = rota;
    registrar(true);
    ouvinte({ canGoBack: true });
    expect(sair).toHaveBeenCalled();
    expect(voltar).not.toHaveBeenCalled();
  });

  it('fecha o app quando não há histórico', () => {
    registrar(true);
    ouvinte({ canGoBack: false });
    expect(sair).toHaveBeenCalled();
  });
});
